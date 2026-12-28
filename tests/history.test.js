import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

const memory = new Map();
globalThis.window = { localStorage: {
  getItem: (k) => memory.get(k) ?? null,
  setItem: (k, v) => memory.set(k, String(v)),
  removeItem: (k) => memory.delete(k),
} };

const { createHistoryStore } = await import('../src/utils/historyFactory.js');
const { getKomikLastRead, parseChapterNum, saveReadingPosition } = await import('../src/utils/komikHistory.js');
const { getWatchHistory } = await import('../src/utils/watchHistory.js');
const { getBookmarks, isBookmarked, removeBookmark, toggleBookmark } = await import('../src/utils/bookmarks.js');

beforeEach(() => memory.clear());

test('re-adding an episode keeps its progress and moves it to the top', () => {
  const store = createHistoryStore('k', 5);
  store.addToHistory({ episodeId: 'a' });
  store.updateProgress('a', 600.7, 1500);
  store.addToHistory({ episodeId: 'b' });
  store.addToHistory({ episodeId: 'a', title: 'A' });
  const [first] = store.getHistory();
  assert.equal(first.episodeId, 'a');
  assert.equal(first.currentTime, 600);
});

test('the oldest entries are evicted beyond the cap', () => {
  const store = createHistoryStore('k', 2);
  ['a', 'b', 'c'].forEach((episodeId) => store.addToHistory({ episodeId }));
  assert.deepEqual(store.getHistory().map((h) => h.episodeId), ['c', 'b']);
});

test('anime history migrates from the old key', () => {
  memory.set('funknime_watch_history', JSON.stringify([{ episodeId: 'old' }]));
  assert.equal(getWatchHistory()[0].episodeId, 'old');
  assert.equal(memory.has('funknime_watch_history'), false);
});

test('reading position keeps a known poster when a later save lacks one', () => {
  const base = { komikSlug: 'x', chapterSlug: 'x-chapter-1', chapterTitle: 'X 1', totalImages: 10 };
  saveReadingPosition({ ...base, page: 0, poster: 'https://p/x.jpg', komikTitle: 'X' });
  saveReadingPosition({ ...base, page: 4 });
  const last = getKomikLastRead('x');
  assert.equal(last.poster, 'https://p/x.jpg');
  assert.equal(last.lastPageIndex, 4);
  assert.equal(last.scrollProgress, 50);
});

test('chapter numbers parse from current and Westmanga slugs', () => {
  assert.equal(parseChapterNum('nano-machine-chapter-343'), '343');
  assert.equal(parseChapterNum('nano-machine-chapter-1-bahasa-indonesia'), '1');
  assert.equal(parseChapterNum('nano-machine'), null);
});

test('bookmarks toggle and stay separated by kind', () => {
  assert.equal(toggleBookmark('anime', { id: 'a' }), true);
  assert.equal(isBookmarked('anime', 'a'), true);
  assert.deepEqual(getBookmarks('komik'), []);
  assert.equal(toggleBookmark('anime', { id: 'a' }), false);
  toggleBookmark('komik', { id: 'k' });
  removeBookmark('komik', 'k');
  assert.deepEqual(getBookmarks('komik'), []);
});
