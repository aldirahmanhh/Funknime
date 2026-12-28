import { createHistoryStore, formatTime } from './historyFactory.js';

const store = createHistoryStore('mrfunk_watch_history', 100, {
  idField: 'episodeId',
  migrateFrom: 'funknime_watch_history',
});

export const getWatchHistory = store.getHistory;
export const addToWatchHistory = store.addToHistory;
export const updateWatchProgress = store.updateProgress;
export const getWatchProgress = store.getProgress;
export const clearWatchHistory = store.clearHistory;
export { formatTime };
