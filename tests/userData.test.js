import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { memory } from './browserStorage.js';

const list = await import('../src/utils/myList.js');
const { cleanSnapshot, mergeSnapshots } = await import('../src/utils/mergeData.js');
const { createWatchMeter, dayKey, getStats, summarizeStats } = await import('../src/utils/stats.js');
const { createBackup, restoreBackup } = await import('../src/utils/userData.js');
const { buildIndex, searchIndex } = await import('../src/services/titleIndex.js');
const { normalizeTitleList } = await import('../src/services/api.js');

beforeEach(() => memory.clear());

const ANIME = 'mrfunk_bookmarks_anime';
const HISTORY = 'mrfunk_watch_history';
const show = { id: 'otakudesu:show', title: 'Show', poster: '' };

test('old bookmarks become planned titles and link to their page', () => {
  memory.set(ANIME, JSON.stringify([{ ...show, url: 'https://evil.example', savedAt: 1 }]));
  const [entry] = list.getList('anime');
  assert.equal(entry.status, 'plan');
  assert.equal(list.entryPath('anime', entry.id), '/anime/otakudesu/show');
});

test('watching moves a planned title along but never reopens a finished one', () => {
  list.saveToList('anime', show, 'plan');
  list.markStarted('anime', show.id);
  assert.equal(list.getListEntry('anime', show.id).status, 'watching');
  list.saveToList('anime', show, 'done');
  list.markStarted('anime', show.id);
  assert.equal(list.getListEntry('anime', show.id).status, 'done');
});

test('new episodes: the first number is the baseline, later ones are news until seen', () => {
  list.saveToList('anime', show, 'watching');
  list.updateLatest('anime', () => 5);
  assert.equal(list.countNew(), 0);
  list.updateLatest('anime', () => 6);
  assert.equal(list.countNew(), 1);
  // Another provider being behind must not bring the mark back later.
  list.markSeen('anime', show.id, 4);
  assert.equal(list.countNew(), 0);
  list.updateLatest('anime', () => 6);
  assert.equal(list.countNew(), 0);
});

test('titles are matched across providers by name', () => {
  const lookup = list.createAnimeLookup([{ animeId: 'show', title: 'Show', episodes: 7 }]);
  assert.equal(lookup({ id: 'otakudesu:show', title: 'x' }), 7);
  assert.equal(lookup({ id: 'samehadaku:other-slug', title: ' SHOW ' }), 7);
  assert.equal(lookup({ id: 'samehadaku:nope', title: 'Nope' }), undefined);
});

const snap = (stores, removed = {}, stats = {}) => ({ stores, removed, stats });

test('merge keeps the newest version of an item from either device', () => {
  const phone = snap({ [HISTORY]: [{ episodeId: 'e1', currentTime: 10, timestamp: 100 }] });
  const laptop = snap({ [HISTORY]: [{ episodeId: 'e1', currentTime: 90, timestamp: 200 }, { episodeId: 'e2', timestamp: 50 }] });
  for (const merged of [mergeSnapshots(phone, laptop), mergeSnapshots(laptop, phone)]) {
    assert.deepEqual(merged.stores[HISTORY].map((h) => [h.episodeId, h.currentTime]), [['e1', 90], ['e2', undefined]]);
  }
});

test('merge does not bring back removed items, unless they were added again later', () => {
  const other = snap({ [ANIME]: [{ id: 'a', savedAt: 100 }, { id: 'b', savedAt: 100 }, { id: 'c', savedAt: 300 }] });
  const mine = snap({}, { [ANIME]: { a: 200, c: 200 } });
  assert.deepEqual(mergeSnapshots(mine, other).stores[ANIME].map((e) => e.id), ['c', 'b']);
  const cleared = snap({}, { [ANIME]: { '*': 200 } });
  assert.deepEqual(mergeSnapshots(cleared, other).stores[ANIME].map((e) => e.id), ['c']);
});

test('merge adds the time of two devices and is idempotent', () => {
  const day = '2026-01-02';
  const phone = snap({}, {}, { phone: { days: { [day]: 60 }, opens: { anime: 1 } } });
  const laptop = snap({}, {}, { laptop: { days: { [day]: 30 }, opens: { anime: 2 } } });
  const once = mergeSnapshots(phone, laptop);
  assert.deepEqual(mergeSnapshots(once, phone), once);
  const summary = summarizeStats(once.stats, new Date(2026, 0, 2));
  assert.equal(summary.totalSeconds, 90);
  assert.equal(summary.opens.anime, 3);
});

test('foreign or malformed data is reduced to a valid snapshot', () => {
  for (const junk of [null, 'x', [], { stores: 5 }, { stores: { [ANIME]: 'no' }, removed: [], stats: [] }]) {
    assert.deepEqual(cleanSnapshot(junk).stores[ANIME], []);
  }
  const dirty = snap({ [ANIME]: [{ id: 'a', nested: { x: 1 }, title: 'A' }, { id: 5 }, null], unknown: [{ id: 'z' }] });
  assert.deepEqual(cleanSnapshot(dirty).stores[ANIME], [{ id: 'a', title: 'A' }]);
  assert.equal('unknown' in cleanSnapshot(dirty).stores, false);
});

test('a backup restores into an empty browser and rejects other files', () => {
  list.saveToList('anime', show, 'watching');
  const file = createBackup();
  memory.clear();
  restoreBackup(file);
  assert.equal(list.getListEntry('anime', show.id).status, 'watching');
  assert.throws(() => restoreBackup('{"hello":1}'), /bukan cadangan/);
  assert.throws(() => restoreBackup('not json'), /bukan cadangan/);
});

test('watch time counts playback, not seeks or rewinds', () => {
  const meter = createWatchMeter();
  [100, 105, 110, 900, 905, 300, 305].forEach(meter);
  assert.equal(summarizeStats(getStats()).totalSeconds, 20);
});

test('a streak survives a day that has not started yet', () => {
  const now = new Date(2026, 2, 1);
  const days = Object.fromEntries([1, 2, 4].map((back) => [dayKey(new Date(2026, 2, 1 - back)), 60]));
  assert.equal(summarizeStats({ d: { days } }, now).streak, 2);
});

test('title suggestions ignore case, accents and punctuation; prefixes come first', () => {
  const index = buildIndex(normalizeTitleList({ data: { list: [{ startWith: 'X', animeList: [
    { title: 'Boruto: Naruto Next Generations', animeId: 'b' },
    { title: 'Naruto On-Going', animeId: 'n' },
    { title: 'Pokémon', animeId: 'p' },
    { title: 'Tanpa id' },
  ] }] } }).data.list);
  assert.equal(searchIndex(index, 'naruto')[0].title, 'Naruto');
  assert.deepEqual(searchIndex(index, 'NARUTO').map((a) => a.animeId), ['n', 'b']);
  assert.deepEqual(searchIndex(index, 'next-gen boruto').map((a) => a.animeId), ['b']);
  assert.deepEqual(searchIndex(index, 'pokemon').map((a) => a.animeId), ['p']);
  assert.deepEqual(searchIndex(index, '  '), []);
});
