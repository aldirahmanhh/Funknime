import { readList, writeJSON } from './storage.js';

const KEY = 'mrfunk_searches';
const MAX_ITEMS = 8;

export const getSearches = () => readList(KEY).filter((q) => typeof q === 'string');

export const addSearch = (query) => {
  const q = query.trim();
  if (q.length < 2) return;
  const others = getSearches().filter((s) => s.toLowerCase() !== q.toLowerCase());
  writeJSON(KEY, [q, ...others].slice(0, MAX_ITEMS));
};

export const clearSearches = () => writeJSON(KEY, []);
