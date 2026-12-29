import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { memory } from './browserStorage.js';

const { createHistoryStore } = await import('../src/utils/historyFactory.js');
const { komikHistory, parseChapterNum, saveReadingPosition } = await import('../src/utils/komikHistory.js');
const { animeHistory } = await import('../src/utils/watchHistory.js');
const { buildContinueList, showKey } = await import('../src/utils/continueList.js');

beforeEach(() => memory.clear());

const episode = (episodeId, extra) => ({ episodeId, animeId: 'show', animeTitle: 'Show', ...extra });

test('re-adding an episode keeps its progress and moves it to the top', () => {
  const store = createHistoryStore('k', 5);
  store.addToHistory(episode('a'));
  store.updateProgress('a', 600.7, 1500);
  store.addToHistory(episode('b'));
  store.addToHistory(episode('a'));
  const [first] = store.getHistory();
  assert.equal(first.episodeId, 'a');
  assert.equal(first.currentTime, 600);
});

test('re-opening an episode without a poster keeps the known one', () => {
  const store = createHistoryStore('k');
  store.addToHistory(episode('a', { poster: 'https://p/a.jpg' }));
  store.addToHistory(episode('a', { poster: '' }));
  assert.equal(store.find('a').poster, 'https://p/a.jpg');
});

test('the oldest entries are evicted beyond the cap', () => {
  const store = createHistoryStore('k', 2);
  ['a', 'b', 'c'].forEach((id) => store.addToHistory(episode(id)));
  assert.deepEqual(store.getHistory().map((h) => h.episodeId), ['c', 'b']);
});

test('posts that are not episodes never show up', () => {
  const store = createHistoryStore('k');
  store.addToHistory(episode('tutorial', { episodeTitle: 'Cara Melewati Shortlink' }));
  store.addToHistory(episode('break', { episodeTitle: 'Show HIATUS' }));
  assert.deepEqual(store.getHistory(), []);
});

test('anime history migrates from the old key', () => {
  memory.set('funknime_watch_history', JSON.stringify([episode('old')]));
  assert.equal(animeHistory.getHistory()[0].episodeId, 'old');
  assert.equal(memory.has('funknime_watch_history'), false);
});

test('reading position keeps a known poster when a later save lacks one', () => {
  const base = { komikSlug: 'x', chapterSlug: 'x-chapter-1', chapterTitle: 'X 1', totalImages: 10 };
  saveReadingPosition({ ...base, page: 0, poster: 'https://p/x.jpg', komikTitle: 'X' });
  saveReadingPosition({ ...base, page: 4 });
  const last = komikHistory.find('x');
  assert.equal(last.poster, 'https://p/x.jpg');
  assert.equal(last.lastPageIndex, 4);
  assert.equal(last.scrollProgress, 50);
});

test('chapter numbers parse from current and Westmanga slugs', () => {
  assert.equal(parseChapterNum('nano-machine-chapter-343'), '343');
  assert.equal(parseChapterNum('nano-machine-chapter-1-bahasa-indonesia'), '1');
  assert.equal(parseChapterNum('nano-machine'), null);
});

test('continue list: one card per title, resuming the newest episode', () => {
  const list = buildContinueList({
    anime: [
      episode('show-episode-3', { episodeTitle: 'Show Episode 3', provider: 'otakudesu', currentTime: 60, duration: 120, timestamp: 30 }),
      episode('show-episode-2', { episodeTitle: 'Show Episode 2', timestamp: 20 }),
    ],
    komik: [{ komikSlug: 'k', chapterSlug: 'k-chapter-1', komikTitle: 'K', scrollProgress: 40, timestamp: 40 }],
  });
  assert.deepEqual(list.map((i) => i.label), ['Chapter 1', 'Episode 3']);
  assert.equal(list[1].to, '/watch/show-episode-3?provider=otakudesu');
  assert.equal(list[1].progress, 0.5);
});

test('continue list: a show watched on two providers is one card, and goes as one', () => {
  animeHistory.addToHistory(episode('a1', { animeId: 'show-otaku' }));
  animeHistory.addToHistory(episode('b1', { animeId: 'show-same', animeTitle: 'SHOW' }));
  animeHistory.addToHistory(episode('c1', { animeId: 'other', animeTitle: 'Other' }));
  assert.equal(buildContinueList({ anime: animeHistory.getHistory() }).length, 2);
  animeHistory.removeWhere((h) => showKey(h) === 'show');
  assert.deepEqual(animeHistory.getHistory().map((h) => h.episodeId), ['c1']);
});

test('continue list: a finished episode moves on, a finished show disappears', () => {
  const done = { episodeTitle: 'Show Episode 3', currentTime: 119, duration: 120, provider: 'otakudesu' };
  const [next] = buildContinueList({ anime: [episode('show-episode-3', { ...done, nextEpisodeId: 'show-episode-4' })] });
  assert.equal(next.label, 'Episode 4');
  assert.equal(next.to, '/watch/show-episode-4?provider=otakudesu');
  assert.deepEqual(buildContinueList({ anime: [episode('show-episode-3', done)] }), []);
});
