import { animeAPI } from './api.js';

/**
 * Every anime title, downloaded once and searched locally. Typing must not
 * spend the provider's request limit (40 per minute).
 */
const fold = (text) => String(text ?? '')
  .normalize('NFKD')
  .replace(/\p{M}/gu, '')
  .toLowerCase()
  .replace(/[^\p{L}\p{N}]+/gu, ' ')
  .trim();

export const buildIndex = (list) => (list ?? [])
  .flatMap((group) => group.animeList ?? [])
  .filter((a) => a.animeId && a.title)
  .map(({ title, animeId }) => ({ title, animeId, text: fold(title) }));

/** Titles containing every word of the query; prefix matches come first. */
export const searchIndex = (index, query, limit = 6) => {
  const text = fold(query);
  if (!text) return [];
  const words = text.split(' ');
  const rank = (entry) => (entry.text.startsWith(text) ? 0 : ` ${entry.text}`.includes(` ${text}`) ? 1 : 2);
  return index
    .filter((entry) => words.every((w) => entry.text.includes(w)))
    .map((entry) => ({ entry, rank: rank(entry) }))
    .sort((a, b) => a.rank - b.rank || a.entry.text.length - b.entry.text.length)
    .slice(0, limit)
    .map(({ entry }) => entry);
};

let pending = null;
export const loadAnimeIndex = () => {
  pending ??= animeAPI.getUnlimited().then(
    (res) => buildIndex(res?.data?.list),
    (err) => { pending = null; throw err; },
  );
  return pending;
};
