import { createHistoryStore } from './historyFactory.js';

export const komikHistory = createHistoryStore('mrfunk_komik_history', 100, { idField: 'komikSlug' });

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

/**
 * Remember the reading position. Unknown `poster`/`komikTitle` are left out so
 * they never erase values saved earlier.
 */
export const saveReadingPosition = ({
  komikSlug, chapterSlug, chapterTitle, nextChapterSlug, page, totalImages, komikTitle, poster,
}) => {
  komikHistory.addToHistory({
    komikSlug,
    chapterSlug,
    chapterTitle,
    nextChapterSlug: nextChapterSlug ?? '',
    totalImages,
    lastPageIndex: page,
    scrollProgress: totalImages > 0 ? ((page + 1) / totalImages) * 100 : 0,
    ...(komikTitle ? { komikTitle } : {}),
    ...(poster ? { poster } : {}),
  });
};
