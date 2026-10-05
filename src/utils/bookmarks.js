const KEYS = {
  anime: 'mrfunk_bookmarks_anime',
  donghua: 'mrfunk_bookmarks_donghua',
  komik: 'mrfunk_bookmarks_komik',
};
const MAX_ITEMS = 200;

const read = (kind) => {
  try {
    const raw = window.localStorage.getItem(KEYS[kind]);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

const write = (kind, list) => {
  try {
    window.localStorage.setItem(KEYS[kind], JSON.stringify(list));
  } catch {
    // Ignore localStorage errors (quota, privacy mode)
  }
};

export const getBookmarks = (kind) => {
  if (typeof window === 'undefined' || !KEYS[kind]) return [];
  return read(kind);
};

export const isBookmarked = (kind, id) => {
  if (typeof window === 'undefined' || !id || !KEYS[kind]) return false;
  return read(kind).some((b) => b?.id === id);
};

export const toggleBookmark = (kind, entry) => {
  if (typeof window === 'undefined' || !KEYS[kind] || !entry?.id) return false;
  const list = read(kind);
  const idx = list.findIndex((b) => b?.id === entry.id);
  let saved;
  if (idx >= 0) {
    list.splice(idx, 1);
    saved = false;
  } else {
    list.unshift({ ...entry, savedAt: Date.now() });
    saved = true;
  }
  write(kind, list.slice(0, MAX_ITEMS));
  return saved;
};

export const removeBookmark = (kind, id) => {
  if (typeof window === 'undefined' || !KEYS[kind] || !id) return;
  write(kind, read(kind).filter((b) => b?.id !== id));
};
