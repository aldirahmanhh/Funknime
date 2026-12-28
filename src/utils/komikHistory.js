import { createHistoryStore, formatTime } from './historyFactory.js';

const store = createHistoryStore('mrfunk_komik_history', 100, { idField: 'komikSlug' });

/**
 * Chapter number from a chapter slug: "nano-machine-chapter-12-5" -> "12-5".
 * Slugs saved from Westmanga end in "-bahasa-indonesia", stripped first.
 * @param {string} chapterSlug
 * @returns {string|null}
 */
export const parseChapterNum = (chapterSlug) => {
  const s = String(chapterSlug || '').replace(/-bahasa-indonesia$/i, '');
  return s.match(/-chapter-([\w.-]+)$/i)?.[1] ?? null;
};

export const getKomikLastRead = (komikSlug) =>
  store.getHistory().find((h) => h.komikSlug === komikSlug) ?? null;

/**
 * Remember the reading position. Unknown `poster`/`komikTitle` are left out so
 * they never erase values saved earlier.
 */
export const saveReadingPosition = ({ komikSlug, chapterSlug, chapterTitle, page, totalImages, komikTitle, poster }) => {
  store.addToHistory({
    komikSlug,
    chapterSlug,
    chapterTitle,
    totalImages,
    lastPageIndex: page,
    scrollProgress: totalImages > 0 ? ((page + 1) / totalImages) * 100 : 0,
    ...(komikTitle ? { komikTitle } : {}),
    ...(poster ? { poster } : {}),
  });
};

export const getKomikHistory = store.getHistory;
export const clearKomikHistory = store.clearHistory;
export { formatTime };
