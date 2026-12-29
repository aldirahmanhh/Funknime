/** In-memory localStorage. Import before any module that reads storage. */
export const memory = new Map();

globalThis.window = { localStorage: {
  getItem: (k) => memory.get(k) ?? null,
  setItem: (k, v) => memory.set(k, String(v)),
  removeItem: (k) => memory.delete(k),
} };
globalThis.localStorage = globalThis.window.localStorage;
