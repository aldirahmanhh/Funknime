import { createHistoryStore } from './historyFactory.js';

export const animeHistory = createHistoryStore('mrfunk_watch_history', 100, {
  migrateFrom: 'funknime_watch_history',
});
export const donghuaHistory = createHistoryStore('mrfunk_donghua_history');
