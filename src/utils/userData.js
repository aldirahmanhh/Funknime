import { mergeSnapshots, STORES } from './mergeData.js';
import { getStats, STATS_KEY } from './stats.js';
import { readList, readRemoved, writeJSON, writeRemoved } from './storage.js';

export const readSnapshot = () => ({
  stores: Object.fromEntries(Object.keys(STORES).map((key) => [key, readList(key)])),
  removed: readRemoved(),
  stats: getStats(),
});

/** Merge a snapshot into this browser. Nothing newer here is lost. */
export const applySnapshot = (incoming) => {
  const merged = mergeSnapshots(readSnapshot(), incoming);
  Object.entries(merged.stores).forEach(([key, list]) => writeJSON(key, list));
  writeRemoved(merged.removed);
  writeJSON(STATS_KEY, merged.stats);
};

const BACKUP_APP = 'mrfunk';

export const createBackup = () =>
  JSON.stringify({ app: BACKUP_APP, version: 1, createdAt: new Date().toISOString(), ...readSnapshot() });

export const restoreBackup = (text) => {
  let data = null;
  try { data = JSON.parse(text); } catch { /* reported below */ }
  if (data?.app !== BACKUP_APP) throw new Error('File ini bukan cadangan MrFunk.');
  applySnapshot(data);
};
