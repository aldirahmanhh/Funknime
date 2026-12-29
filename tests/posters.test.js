import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { memory } from './browserStorage.js';

const { recoverPoster } = await import('../src/services/posters.js');
const { animeHistory } = await import('../src/utils/watchHistory.js');
const { getList, parseListId, saveToList } = await import('../src/utils/myList.js');

/** Answers by path fragment; anything else is a 503. */
const serve = (answers) => {
  const asked = [];
  globalThis.fetch = async (url) => {
    asked.push(url);
    const hit = Object.entries(answers).find(([part]) => url.includes(part));
    return new Response(JSON.stringify(hit ? { data: hit[1] } : {}), { status: hit ? 200 : 503 });
  };
  return asked;
};
const add = (episodeId, animeId, animeTitle, poster) =>
  animeHistory.addToHistory({ episodeId, animeId, animeTitle, provider: 'otakudesu', poster });
const recover = (episodeId) => {
  const { animeId, animeTitle, provider, poster } = animeHistory.find(episodeId);
  return recoverPoster('anime', { slug: animeId, title: animeTitle, provider, poster });
};
const posters = () => Object.fromEntries(animeHistory.getHistory().map((h) => [h.episodeId, h.poster]));

beforeEach(() => memory.clear());

test('a missing poster is taken from another episode without a request', async () => {
  const asked = serve({});
  add('a1', 'a', 'Alpha', 'https://p/a.jpg');
  add('a2', 'a', 'Alpha', '');
  await recover('a2');
  assert.deepEqual(posters(), { a1: 'https://p/a.jpg', a2: 'https://p/a.jpg' });
  assert.equal(asked.length, 0);
});

test('a dead poster is replaced on every episode, order and dates untouched', async () => {
  serve({ '/anime/anime/b': { title: 'Beta', poster: 'https://new/b.jpg' } });
  add('b1', 'b', 'Beta', 'https://dead/b.jpg');
  add('b2', 'b', 'Beta', 'https://dead/b.jpg');
  add('c1', 'c', 'Gamma', 'https://p/c.jpg');
  const before = animeHistory.getHistory();
  await recover('b2');
  assert.deepEqual(posters(), { b1: 'https://new/b.jpg', b2: 'https://new/b.jpg', c1: 'https://p/c.jpg' });
  assert.deepEqual(animeHistory.getHistory().map((h) => [h.episodeId, h.timestamp]), before.map((h) => [h.episodeId, h.timestamp]));
});

test('with its own provider down, another one is searched; other titles are refused', async () => {
  serve({ '/samehadaku/search': { animeList: [
    { title: 'Omega Quest Zero', poster: 'https://p/wrong.jpg' },
    { title: 'Delta Force Academy [BATCH]', poster: 'https://p/d.jpg' },
  ] } });
  add('d1', 'd', 'Delta Force Academy', '');
  add('e1', 'e', 'Epsilon', '');
  await recover('d1');
  await recover('e1');
  assert.deepEqual(posters(), { d1: 'https://p/d.jpg', e1: '' });
});

test('a poster that stays dead is asked for once per visit', async () => {
  const asked = serve({ '/anime/anime/f': { title: 'Zeta', poster: 'https://dead/f.jpg' } });
  add('f1', 'f', 'Zeta', 'https://dead/f.jpg');
  await recover('f1');
  const first = asked.length;
  await recover('f1');
  assert.ok(first > 0);
  assert.equal(asked.length, first);
  assert.equal(posters().f1, 'https://dead/f.jpg');
});

test('a dead poster in the list is replaced there and in the history', async () => {
  const asked = serve({ '/samehadaku/anime/g': { title: 'Eta', poster: 'https://new/g.jpg' } });
  add('g1', 'g', 'Eta', 'https://dead/g.jpg');
  saveToList('anime', { id: 'samehadaku:g', title: 'Eta', poster: 'https://dead/g.jpg' }, 'done');
  const [before] = getList('anime');
  await recoverPoster('anime', { ...before, ...parseListId('anime', before.id) });
  assert.deepEqual(getList('anime'), [{ ...before, poster: 'https://new/g.jpg' }]);
  assert.equal(posters().g1, 'https://new/g.jpg');
  assert.equal(asked.length, 1);
});

test('changing the status of a listed title keeps its poster', () => {
  saveToList('komik', { id: 'k', title: 'K', poster: 'https://p/k.jpg' }, 'plan');
  saveToList('komik', { id: 'k', title: 'K', poster: '' }, 'done');
  assert.equal(getList('komik')[0].poster, 'https://p/k.jpg');
});
