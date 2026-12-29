import { markRemoved, readList, writeJSON } from './storage.js';

/** Seconds as m:ss or h:mm:ss; null when there is nothing to show. */
export const formatTime = (seconds) => {
  if (!(seconds > 0)) return null;
  const s = Math.floor(seconds);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = String(s % 60).padStart(2, '0');
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${sec}` : `${m}:${sec}`;
};

/**
 * Providers leak posts that are not episodes into their lists: shortlink
 * tutorials, "[ADS]" stubs, hiatus announcements.
 */
const JUNK_TITLE_PATTERN = /shortlink|melewati|\[ads\]|\bhiatus\b|tayang kembali/i;
export const isJunkTitle = (title) => typeof title === 'string' && JUNK_TITLE_PATTERN.test(title);

/** True when the entry has no identity, no title, or a junk title. */
export const isJunkHistoryEntry = (item) => {
  if (!item || typeof item !== 'object') return true;
  if (!(item.animeId || item.episodeId || item.komikSlug || item.chapterSlug)) return true;
  const title = `${item.animeTitle || item.komikTitle || ''} ${item.episodeTitle || item.chapterTitle || ''}`;
  return !title.trim() || isJunkTitle(title);
};

/**
 * localStorage history, newest first.
 * @param {string} key
 * @param {number} [max=100]
 * @param {{ migrateFrom?: string, idField?: string }} [options]
 */
export const createHistoryStore = (key, max = 100, { migrateFrom, idField = 'episodeId' } = {}) => {
  const save = (list) => writeJSON(key, list.slice(0, max));

  const migrate = () => {
    try {
      const old = window.localStorage.getItem(migrateFrom);
      if (!old) return;
      window.localStorage.setItem(key, old);
      window.localStorage.removeItem(migrateFrom);
    } catch { /* storage unavailable: nothing to migrate */ }
  };

  const getHistory = () => {
    if (migrateFrom) migrate();
    return readList(key).filter((item) => !isJunkHistoryEntry(item));
  };
  const find = (id) => getHistory().find((h) => h[idField] === id) ?? null;

  /** Add an entry or move it to the top. Known progress and poster are kept. */
  const addToHistory = (item) => {
    if (!item?.[idField]) return;
    const list = getHistory();
    const known = list.find((h) => h[idField] === item[idField]);
    save([{
      ...known,
      ...item,
      poster: item.poster || known?.poster || '',
      currentTime: known?.currentTime || item.currentTime || 0,
      duration: known?.duration || item.duration || 0,
      timestamp: Date.now(),
    }, ...list.filter((h) => h !== known)]);
  };

  const updateProgress = (id, currentTime, duration) => {
    if (!id || !currentTime) return;
    const list = getHistory();
    const item = list.find((h) => h[idField] === id);
    if (!item) return;
    item.currentTime = Math.floor(currentTime);
    item.duration = Math.floor(duration || 0);
    item.lastWatched = Date.now();
    save(list);
  };

  const getProgress = (id) => find(id)?.currentTime ?? 0;

  /** New poster for every matching entry. Order and dates stay as they are. */
  const replacePoster = (matches, poster) => {
    const list = getHistory();
    if (list.some(matches)) save(list.map((h) => (matches(h) ? { ...h, poster } : h)));
  };

  /** Remove every entry for which `matches(entry)` is true. */
  const removeWhere = (matches) => {
    const list = getHistory();
    list.filter(matches).forEach((h) => markRemoved(key, h[idField]));
    save(list.filter((h) => !matches(h)));
  };

  const clearHistory = () => {
    markRemoved(key, '*');
    save([]);
  };

  return { getHistory, find, addToHistory, updateProgress, getProgress, replacePoster, removeWhere, clearHistory };
};
