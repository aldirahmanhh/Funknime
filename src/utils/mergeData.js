/**
 * Validate and merge user-data snapshots. Pure and dependency-free: the browser
 * uses it for backups, /api/sync uses it on the server.
 *
 * Snapshot: { stores: { [key]: item[] }, removed: { [key]: { [id]: ms } }, stats }
 */
export const STORES = {
  mrfunk_watch_history: { id: 'episodeId', max: 100 },
  mrfunk_donghua_history: { id: 'episodeId', max: 100 },
  mrfunk_komik_history: { id: 'komikSlug', max: 100 },
  mrfunk_bookmarks_anime: { id: 'id', max: 200 },
  mrfunk_bookmarks_donghua: { id: 'id', max: 200 },
  mrfunk_bookmarks_komik: { id: 'id', max: 200 },
};
const MAX_TEXT = 600;
const MAX_REMOVED = 500;
const MAX_DEVICES = 20;
const MAX_DAYS = 400;
const KINDS = ['anime', 'donghua', 'komik'];

const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const positive = (v) => (Number.isFinite(v) && v > 0 ? v : 0);

const timeOf = (item) => Math.max(
  positive(item.timestamp), positive(item.lastWatched), positive(item.updatedAt), positive(item.savedAt),
);

/** Keep flat items made of short text, numbers and booleans. */
const cleanItem = (item, idField) => {
  if (!isObject(item) || typeof item[idField] !== 'string' || !item[idField]) return null;
  const entries = Object.entries(item).filter(([, v]) =>
    typeof v === 'boolean' || Number.isFinite(v) || (typeof v === 'string' && v.length <= MAX_TEXT));
  const clean = Object.fromEntries(entries);
  return clean[idField] ? clean : null;
};

const cleanTimes = (value) => Object.fromEntries(
  Object.entries(isObject(value) ? value : {})
    .filter(([, at]) => positive(at))
    .sort(([, a], [, b]) => b - a)
    .slice(0, MAX_REMOVED),
);

const cleanStats = (stats) => Object.fromEntries(
  Object.entries(isObject(stats) ? stats : {}).filter(([, s]) => isObject(s)).slice(0, MAX_DEVICES).map(([device, s]) => [device, {
    days: Object.fromEntries(
      Object.entries(isObject(s.days) ? s.days : {})
        .filter(([day, sec]) => /^\d{4}-\d{2}-\d{2}$/.test(day) && positive(sec) && sec <= 86400)
        .sort(([a], [b]) => b.localeCompare(a))
        .slice(0, MAX_DAYS),
    ),
    opens: Object.fromEntries(KINDS.map((k) => [k, positive(s.opens?.[k])])),
  }]),
);

/** Coerce anything into a valid snapshot; unknown stores and fields vanish. */
export const cleanSnapshot = (input) => {
  const source = isObject(input) ? input : {};
  const stores = {};
  const removed = {};
  for (const [key, { id, max }] of Object.entries(STORES)) {
    const list = Array.isArray(source.stores?.[key]) ? source.stores[key] : [];
    stores[key] = list.map((item) => cleanItem(item, id)).filter(Boolean).slice(0, max);
    removed[key] = cleanTimes(source.removed?.[key]);
  }
  return { stores, removed, stats: cleanStats(source.stats) };
};

const maxValues = (a = {}, b = {}) => {
  const out = { ...a };
  for (const [k, v] of Object.entries(b)) out[k] = Math.max(out[k] ?? 0, v);
  return out;
};

const mergeItem = (a, b) => {
  const [older, newer] = timeOf(a) > timeOf(b) ? [b, a] : [a, b];
  const merged = { ...older, ...newer };
  // Episode counters only move forward, whichever device saw them.
  for (const field of ['seen', 'latest']) {
    if (a[field] != null || b[field] != null) merged[field] = Math.max(a[field] ?? 0, b[field] ?? 0);
  }
  return merged;
};

/**
 * Union of two snapshots: the newest version of each item wins, and an item is
 * dropped when it was removed after its last change.
 */
export const mergeSnapshots = (first, second) => {
  const a = cleanSnapshot(first);
  const b = cleanSnapshot(second);
  const stores = {};
  const removed = {};
  for (const [key, { id, max }] of Object.entries(STORES)) {
    removed[key] = maxValues(a.removed[key], b.removed[key]);
    const gone = removed[key];
    const byId = new Map();
    for (const item of [...a.stores[key], ...b.stores[key]]) {
      const known = byId.get(item[id]);
      byId.set(item[id], known ? mergeItem(known, item) : item);
    }
    stores[key] = [...byId.values()]
      .filter((item) => timeOf(item) > Math.max(gone[item[id]] ?? -1, gone['*'] ?? -1))
      .sort((x, y) => timeOf(y) - timeOf(x))
      .slice(0, max);
  }
  // Each device counts its own time, so per device the larger value is the later one.
  const stats = { ...a.stats };
  for (const [device, s] of Object.entries(b.stats)) {
    stats[device] = { days: maxValues(stats[device]?.days, s.days), opens: maxValues(stats[device]?.opens, s.opens) };
  }
  return { stores, removed, stats };
};
