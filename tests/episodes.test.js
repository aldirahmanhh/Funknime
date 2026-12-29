import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadEpisode, normalizeEpisode, providerOrder, titleMatchScore } from '../src/services/episodes.js';
import { fallbackServers, isProxied, isProxiedServer, isVideoFile, playableUrl } from '../src/utils/embeds.js';
import { animeEpisodeItems, donghuaEpisodeItems, numberLabel, withHistory } from '../src/utils/episodeItems.js';

const answerWith = (statusOf) => {
  const asked = [];
  globalThis.fetch = async (url) => {
    asked.push(url);
    return new Response('{}', { status: statusOf(url) });
  };
  return asked;
};

test('an outage of the hinted provider is reported as is, without asking the others', async () => {
  const asked = answerWith((url) => (url.includes('/samehadaku/') ? 502 : 503));
  await assert.rejects(loadEpisode('x-episode-1', 'samehadaku'), (e) => e.statusCode === 502);
  assert.equal(asked.length, 1);
});

test('an unknown id is still looked up on the other providers', async () => {
  const asked = answerWith(() => 404);
  await assert.rejects(loadEpisode('y-episode-1', 'otakudesu'), (e) => e.statusCode === 404);
  assert.equal(asked.length, 4);
});

test('an anime link never asks the donghua endpoint', () => {
  assert.deepEqual(providerOrder('naruto-episode-1', 'samehadaku'), ['samehadaku', 'otakudesu', 'animekompi', 'stream']);
  assert.equal(providerOrder('naruto-episode-1', null).includes('donghua'), false);
  assert.deepEqual(providerOrder('btth-episode-1-subtitle-indonesia', null), ['donghua', 'animekompi']);
});

test('the tutorial stub for unknown donghua slugs is not an episode', () => {
  assert.equal(normalizeEpisode('donghua', 'x', { episode: 'Cara', streaming: { servers: [] } }), null);
  const servers = [{ name: 'S', url: 'https://v/1' }];
  assert.equal(normalizeEpisode('donghua', 'x', { episode: 'Cara Melewati Shortlink', streaming: { servers } }), null);
});

test('episodes of every provider get the same shape', () => {
  const stream = normalizeEpisode('stream', 's', { data: {
    title: 'Show Episode 2', stream_links: [{ server: 'A', url: 'https://v/a' }, { server: 'B' }], next_slug: 's3',
  } });
  assert.equal(stream.number, 2);
  assert.equal(stream.defaultUrl, 'https://v/a');
  assert.equal(stream.nextId, 's3');
  assert.deepEqual(stream.qualities[0].servers.map((s) => s.title), ['A']);

  const otakudesu = normalizeEpisode('otakudesu', 'o', { data: {
    title: 'Show Episode 2 Subtitle Indonesia', animeId: 'show', prevEpisode: { episodeId: 'o1' },
    server: { qualities: [{ title: '360p', serverList: [] }, { title: '480p', serverList: [{ title: 'A', serverId: '1' }] }] },
  } });
  assert.equal(otakudesu.animeTitle, 'Show');
  assert.equal(otakudesu.prevId, 'o1');
  assert.deepEqual(otakudesu.qualities.map((q) => q.title), ['480p']);
});

test('an Animekompi episode brings its own detail and skips servers that refuse framing', () => {
  const episode = normalizeEpisode('animekompi', 'show-episode-2', { data: {
    title: 'Show Episode 2', episode: '2', anime_slug: 'show', anime_title: 'Show',
    prev_episode: 'show-episode-1', next_episode: null,
    default_iframe: 'https://pixeldrain.com/u/x',
    mirrors: [
      { name: 'Pixel HD', url: 'https://pixeldrain.com/u/x' },
      { name: 'Rumble [Setting DNS', url: 'https://rumble.com/embed/v1/' },
      { name: 'OK.ru', url: 'https://ok.ru/videoembed/1' },
    ],
    anime: { poster: 'https://p/show.jpg' },
    episode_list: [{ title: null, slug: 'show-episode-1', number: 1 }, { title: 'Show Episode 2', slug: 'show-episode-2', number: 2 }],
  } });
  assert.deepEqual(episode.qualities[0].servers.map((s) => s.title), ['Rumble', 'OK.ru']);
  assert.equal(episode.defaultUrl, 'https://rumble.com/embed/v1/');
  assert.deepEqual([episode.number, episode.animeId, episode.prevId, episode.nextId], [2, 'show', 'show-episode-1', null]);
  assert.equal(episode.detail.poster, 'https://p/show.jpg');
  assert.deepEqual(animeEpisodeItems(episode.detail.episodeList, 'animekompi').map((i) => [i.number, i.title]), [[1, 'Episode 1'], [2, 'Show Episode 2']]);
});

test('title matching tolerates season naming but not other shows', () => {
  assert.ok(titleMatchScore('Sakamoto Days Part 2', 'Sakamoto Days Cour 2 Sub Indo') > 0.6);
  assert.ok(titleMatchScore('Sakamoto Days', 'One Piece') < 0.4);
});

test('blocked hosts go through the proxy, look-alikes do not', () => {
  const url = playableUrl('https://a.desustream.info/x?id=1', 90.4);
  assert.ok(isProxied(url));
  assert.match(url, /&t=90$/);
  assert.equal(isVideoFile(url), false);
  assert.equal(playableUrl('https://desustream.info.evil.example/x'), 'https://desustream.info.evil.example/x');
  assert.equal(isVideoFile('https://v.example/a.mp4?token=1'), true);
  assert.equal(isVideoFile('https://v.example/embed/a'), false);
  assert.equal(playableUrl('https://www.youtube.com/watch?v=abc-1'), 'https://www.youtube.com/embed/abc-1');
});

test('fallback covers every other server once, nearest first', () => {
  const quality = (title, ...names) => ({ title, servers: names.map((name) => ({ title: name, serverId: `${title}${name}` })) });
  const list = [quality('360p', 'vidhide'), quality('480p', 'ondesu', 'filedon', 'mega'), quality('720p', 'ondesuhd')];
  const names = (server) => fallbackServers(list, '480p', server).map((c) => `${c.quality} ${c.server.title}`);
  assert.deepEqual(names(list[1].servers[1]), ['480p mega', '360p vidhide', '720p ondesuhd', '480p ondesu']);
  assert.deepEqual(names(null), ['480p ondesu', '480p filedon', '480p mega', '360p vidhide', '720p ondesuhd']);
});

test('servers behind the proxy are known by label until their URL is', () => {
  assert.deepEqual(['ondesu', 'ondesuhd ', 'updesu', 'odstream', 'vidhide', 'filedon', 'mega'].map((title) => isProxiedServer({ title })),
    [true, true, true, true, false, false, false]);
  assert.equal(isProxiedServer({ title: 'Server', url: 'https://desustream.info/x' }), true);
  assert.equal(isProxiedServer({ title: 'ondesu', url: 'https://filedon.co/embed/x' }), false);
});

test('episode lists run oldest first and carry what was watched', () => {
  const items = animeEpisodeItems([{ title: 2, episodeId: 'b' }, { title: 1, episodeId: 'a' }], 'samehadaku');
  assert.deepEqual(items.map((i) => i.id), ['a', 'b']);
  const [first, second] = withHistory(items, [{ episodeId: 'a', currentTime: 30, duration: 60 }]);
  assert.deepEqual([first.opened, first.progress, second.opened], [true, 0.5, undefined]);

  const donghua = donghuaEpisodeItems({ episodes_list: [
    { slug: 'd2', episode: 'D Episode 2' }, { slug: 'h', episode: 'D HIATUS' }, { slug: 'd1', episode: 'D Episode 1' },
  ] });
  assert.deepEqual(donghua.map((i) => i.number), ['1', '2']);
  assert.deepEqual(['01', '12 END', '12-5', '179-end', null].map(numberLabel), ['1', '12 END', '12.5', '179 END', null]);
});
