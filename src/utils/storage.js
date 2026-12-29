/**
 * JSON in localStorage with change notification. Everything the visitor owns
 * (histories, list, stats) goes through here, so the UI and the account sync
 * learn about every write.
 */
const REMOVED_KEY = 'mrfunk_removed';
const REMOVED_TTL_MS = 180 * 24 * 60 * 60 * 1000;

const listeners = new Set();
let version = 0;

export const readJSON = (key, fallback) => {
  try {
    return JSON.parse(window.localStorage.getItem(key)) ?? fallback;
  } catch {
    return fallback; // corrupt value or storage unavailable
  }
};

export const writeJSON = (key, value) => {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    return; // quota or privacy mode: the site keeps working without saving
  }
  version += 1;
  listeners.forEach((fn) => fn(key));
};

export const readList = (key) => {
  const list = readJSON(key, []);
  return Array.isArray(list) ? list : [];
};

export const subscribe = (fn) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};
export const getVersion = () => version;

/**
 * Removals are remembered so that merging with another device does not bring
 * the item back. `'*'` means the whole store was cleared.
 */
export const readRemoved = () => readJSON(REMOVED_KEY, {});
export const writeRemoved = (removed) => writeJSON(REMOVED_KEY, removed);
export const markRemoved = (key, id) => {
  const now = Date.now();
  const removed = readRemoved();
  const kept = id === '*' ? {} : Object.fromEntries(
    Object.entries(removed[key] ?? {}).filter(([, at]) => now - at < REMOVED_TTL_MS),
  );
  writeRemoved({ ...removed, [key]: { ...kept, [id]: now } });
};
