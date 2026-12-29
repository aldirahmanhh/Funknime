import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizeComicChapter, normalizeComicDetail, normalizeComicPage, normalizeKompiDetail, normalizeKompiSearch,
  normalizeStreamDetail, slugFromUrl,
} from '../src/services/api.js';
import { episodeNumberOf, parseEpisodeNumber } from '../src/utils/episode.js';
import { createMergedPager } from '../src/utils/mergedPager.js';
import { addUnlisted, mergeAnimeLists } from '../src/utils/animeUtils.js';
import { comicImageSources, sizedCover } from '../src/utils/comicImage.js';
import { posterPlaceholder } from '../src/utils/imageOptim.js';
import { applyDonghuaPosters } from '../src/utils/donghuaPosters.js';
import { createMatcher, parseTitle } from '../scripts/donghuaMatch.mjs';
import { resolveMeta } from '../src/utils/seo.js';

test('Animekompi detail drops the batch archive and speaks the common shape', () => {
  const { data } = normalizeKompiDetail({ data: {
    title: 'Show', rating: '8.1', season: 'Fall', year: 2026, genres: [{ name: 'Action', slug: 'action' }], synopsis: 'S',
    episodes: [
      { num: '0', title: 'Download Batch Show', slug: 'show-batch-sub-indo' },
      { num: '1', title: 'Show Episode 01', slug: 'show-episode-01', date: '2026-10-08T20:00:00.000Z' },
    ],
  } });
  assert.deepEqual(data.episodeList, [{ title: 'Show Episode 01', eps: '1', date: '9 Okt 2026', episodeId: 'show-episode-01' }]);
  assert.equal(data.aired, 'Fall 2026');
  assert.deepEqual(data.genreList, [{ title: 'Action' }]);
  // Unknown titles must stay recognisable as such.
  assert.equal(normalizeKompiDetail({ data: null }).data, null);
});

test('Animekompi search results only add titles the others lack', () => {
  const { animeList } = normalizeKompiSearch({ data: [
    { slug: 'a', title: 'Alpha', genres: [{ slug: 'action' }] },
    { slug: 'b', title: 'Beta', genres: [{ slug: 'donghua' }] },
  ] }).data;
  assert.deepEqual(animeList.map((a) => a.isDonghua), [false, true]);
  assert.deepEqual(addUnlisted([{ title: ' alpha ', provider: 'otakudesu' }], animeList).map((a) => a.provider), ['otakudesu', 'animekompi']);
});

test('chapter slugs leaked as source URLs become plain slugs', () => {
  assert.equal(slugFromUrl('https:/bacakomik.cx/nano-machine-chapter-343/'), 'nano-machine-chapter-343');
  assert.equal(slugFromUrl('nano-machine'), 'nano-machine');
  const { navigation } = normalizeComicChapter({ navigation: { next: 'https:/bacakomik.cx/x-chapter-2/', prev: null } });
  assert.deepEqual(navigation, { prev: null, next: 'x-chapter-2' });
});

test('comic detail fills missing chapter titles and drops blocked genres', () => {
  const d = normalizeComicDetail({ detail: {
    title: 'X', type: 'manhwa',
    genres: [{ title: 'Action', slug: 'action' }, { title: 'Lolicon', slug: 'lolicon' }],
    chapters: [{ title: '', slug: 'https:/bacakomik.cx/x-chapter-12-5/' }],
  } });
  assert.equal(d.type, 'Manhwa');
  assert.deepEqual(d.genres.map((g) => g.slug), ['action']);
  assert.equal(d.chapters[0].title, 'Chapter 12-5');
});

test('comic page skips entries without a slug', () => {
  const page = normalizeComicPage({ komikList: [{ title: 'A', slug: 'a', rating: '' }, { title: 'no slug' }], hasNextPage: true });
  assert.equal(page.items.length, 1);
  assert.equal(page.items[0].rating, null);
  assert.equal(page.hasMore, true);
});

test('stream detail exposes the shared episodeList shape', () => {
  const { data } = normalizeStreamDetail({ data: {
    title: 'Naruto', synopsis: 'S', genres: ['Action'],
    episodes: [{ eps_title: 'Episode  001', eps_slug: 'naruto-episode-001' }],
  } });
  assert.deepEqual(data.episodeList, [{ title: 'Episode 001', eps: 1, episodeId: 'naruto-episode-001' }]);
  assert.deepEqual(data.synopsis.paragraphs, ['S']);
});

test('episode numbers never come from the anime name', () => {
  assert.equal(parseEpisodeNumber('Kaiju No. 8 Season 2 Episode 11 Sub Indo'), 11);
  assert.equal(parseEpisodeNumber('Yamada-kun to Lv999'), null);
  assert.equal(parseEpisodeNumber('Group 5'), null);
  assert.equal(parseEpisodeNumber('Eps.12'), 12);
  assert.equal(episodeNumberOf({ title: 'Naruto 12 (End)' }), 12);
  assert.equal(episodeNumberOf({ eps: 0, title: 'Episode 3' }), 0);
});

test('merged pager stops asking a finished provider and ends the list', async () => {
  const asked = [];
  const source = (name, pages) => async (page) => {
    asked.push(`${name}${page}`);
    return { data: { animeList: [{ title: `${name}${page}`, animeId: `${name}${page}` }] }, pagination: { hasNextPage: page < pages } };
  };
  const next = createMergedPager([source('a', 2), source('b', 1)], mergeAnimeLists);
  assert.equal((await next(1)).hasMore, true);
  const second = await next(2);
  assert.deepEqual(second.items.map((i) => i.animeId), ['a2']);
  assert.equal(second.hasMore, false);
  assert.deepEqual(asked, ['a1', 'b1', 'a2']);
});

test('merged pager reports an outage, and survives one dead provider', async () => {
  const down = async () => { throw new Error('down'); };
  await assert.rejects(createMergedPager([down, down], mergeAnimeLists)(1), /down/);
  const ok = async () => ({ data: { animeList: [{ title: 'A' }] }, pagination: { hasNextPage: false } });
  assert.deepEqual((await createMergedPager([down, ok], mergeAnimeLists)(1)).items.map((i) => i.provider), ['samehadaku']);
});

test('merging keeps the first provider id paired with its own provider', () => {
  const [item] = mergeAnimeLists([{ title: 'One  Piece', animeId: 'otaku-id' }], [{ title: 'one piece', animeId: 'same-id' }]);
  assert.equal(item.provider, 'otakudesu');
  assert.equal(item.animeId, 'otaku-id');
  assert.deepEqual(item.providers, ['otakudesu', 'samehadaku']);
});

test('comic covers are resized and placeholders survive markup in titles', () => {
  assert.equal(new URL(sizedCover('https://i2.wp.com/bacakomik.cx/a.jpg?resize=146,208', 320)).search, '?w=320');
  assert.deepEqual(comicImageSources(''), []);
  assert.ok(!decodeURIComponent(posterPlaceholder('<b>&')).includes('<b>'));
});

test('page meta uses its own canonical and clips long descriptions', () => {
  const m = resolveMeta({ title: 'Naruto', description: 'x'.repeat(400) }, '/anime/otakudesu/naruto/');
  assert.equal(m.url, 'https://www.mrfunk.my.id/anime/otakudesu/naruto');
  assert.equal(m.title, 'Naruto | MrFunk');
  assert.ok(m.description.length <= 160);
  assert.match(resolveMeta({ title: 'Riwayat', noindex: true }, '/history').robots, /noindex/);
});

test('donghua posters are swapped in lists, episodes and details, never in the cached body', () => {
  const posters = { a: 'bx1.jpg' };
  const list = { ongoing_donghua: [{ slug: 'a', poster: 'old' }, { slug: 'b', poster: 'keep' }] };
  const out = applyDonghuaPosters(list, posters);
  assert.match(out.ongoing_donghua[0].poster, /anilist.*bx1\.jpg$/);
  assert.equal(out.ongoing_donghua[1].poster, 'keep');
  assert.equal(list.ongoing_donghua[0].poster, 'old');
  assert.match(applyDonghuaPosters({ poster: 'old' }, posters, 'a').poster, /bx1/);
  assert.match(applyDonghuaPosters({ donghua_details: { slug: 'a', poster: 'old' } }, posters).donghua_details.poster, /bx1/);
  assert.equal(applyDonghuaPosters({ data: [{ slug: 'constructor', poster: 'keep' }] }, posters).data[0].poster, 'keep');
  assert.equal(applyDonghuaPosters({}, { b: 'https://other/b.jpg' }, 'b').poster, 'https://other/b.jpg');
});

test('donghua titles match the right season, then the series, never a namesake', () => {
  const media = (english, native, synonyms = []) => ({ title: { english, romaji: null, native }, synonyms });
  const one = media('Perfect World', '完美世界');
  const three = media(null, '完美世界 第3季', ['Perfect World 3']);
  const film = media('Renegade Immortal: Battle of Gods', null);
  const match = createMatcher([one, three, film]);
  assert.deepEqual(match(['Perfect World Season 3']), { entry: three, exact: true });
  assert.equal(match(['Perfect World']).entry, one);
  assert.equal(match(['Unknown', '完美世界']).entry, one);
  assert.equal(match(['Unknown', '完美世界 / 完美世界动画']).entry, one);
  assert.equal(match(['Perfect World Season 5']).exact, false);
  assert.equal(match(['Renegade Immortal']), null);
  assert.deepEqual(parseTitle('36 Cavalry'), { base: '36 cavalry', season: 1 });
});
