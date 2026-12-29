/** Title matching between the donghua catalogue and AniList or Bangumi. */

const normalize = (text) => text
  .normalize('NFKD')
  .replace(/\p{M}/gu, '')
  .toLowerCase()
  .replace(/[’‘'`]/g, '')
  .replace(/[^\p{L}\p{N}]+/gu, ' ')
  .replace(/\b(the|subtitle indonesia|sub indo)\b/g, ' ')
  .replace(/\s+/g, ' ')
  .trim();

const CJK_DIGITS = '一二三四五六七八九十';
const SEASON_PATTERNS = [
  /\b(?:season|part|s) ?(\d{1,2})\b/,
  /\b(\d{1,2})(?:st|nd|rd|th) season\b/,
  /第 ?([\d一二三四五六七八九十]{1,2}) ?[季部]/,
  /(?<=\S) (\d{1,2})$/,
];

/** Split a title into its series name and season number (1 when absent). */
export const parseTitle = (title) => {
  const text = normalize(title);
  for (const pattern of SEASON_PATTERNS) {
    const match = text.match(pattern);
    if (!match) continue;
    const base = text.replace(match[0], ' ').replace(/\s+/g, ' ').trim();
    const season = Number(match[1]) || CJK_DIGITS.indexOf(match[1]) + 1;
    if (base && season > 0) return { base, season };
  }
  return { base: text, season: 1 };
};

const isUsable = (base) => base.length >= 4 || /\p{Script=Han}{2}/u.test(base);

/** "Ancient Supremacy [Yishi Duzun]", "A, B" and "A / B" each carry several names. */
export const namesOf = (texts) => texts
  .filter(Boolean)
  .flatMap((t) => [t, t.replace(/[[(].*?[\])]/g, ' '), ...[...t.matchAll(/[[(](.*?)[\])]/g)].map((m) => m[1]), ...t.split(/[,;，、|]| \/ /)])
  .map((t) => t.trim())
  .filter(Boolean);

/** @param {object[]} media - AniList entries, most popular first */
export const createMatcher = (media) => {
  const index = new Map();
  for (const entry of media) {
    const { romaji, english, native } = entry.title;
    for (const name of [english, romaji, native, ...entry.synonyms].filter(Boolean)) {
      const { base, season } = parseTitle(name);
      if (!isUsable(base)) continue;
      const seasons = index.get(base) ?? index.set(base, new Map()).get(base);
      if (!seasons.has(season)) seasons.set(season, entry);
    }
  }

  /** Best entry for any of the names: right season first, else the same series. */
  return (texts) => {
    let sameSeries = null;
    // The season usually appears in only one of the names.
    const parsed = namesOf(texts).map(parseTitle);
    const season = Math.max(1, ...parsed.map((p) => p.season));
    for (const { base } of parsed) {
      const seasons = index.get(base);
      if (!seasons) continue;
      if (seasons.has(season)) return { entry: seasons.get(season), exact: true };
      sameSeries ??= seasons.get(Math.max(...seasons.keys()));
    }
    return sameSeries && { entry: sameSeries, exact: false };
  };
};
