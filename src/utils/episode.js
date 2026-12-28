/**
 * Episode number from an explicit episode marker: "Episode 12", "Ep 12",
 * "Eps.12", "naruto-episode-012". Deliberately never falls back to loose
 * digits: names like "Lv999", "Kaiju No. 8" or "Season 1" would poison it.
 * @param {string|number|null|undefined} value
 * @returns {number|null}
 */
export const parseEpisodeNumber = (value) => {
  if (typeof value === 'number') return value;
  const m = String(value ?? '').match(/\bep(?:isode|s)?[\s.:-]*(\d+)/i);
  return m ? parseInt(m[1], 10) : null;
};

/**
 * Number of an episode-list entry from any provider. Dedicated number fields
 * win, then the episode marker, then the trailing number ("Naruto 12 (End)").
 * @param {Object} ep
 * @returns {number|null}
 */
export const episodeNumberOf = (ep) => {
  const direct = parseInt(ep?.eps ?? ep?.episodeNumber ?? ep?.number ?? '', 10);
  if (!Number.isNaN(direct)) return direct;
  const title = ep?.title ?? ep?.episode ?? '';
  const marked = parseEpisodeNumber(title);
  if (marked != null) return marked;
  const trailing = String(title).match(/(\d+)\D*$/);
  return trailing ? parseInt(trailing[1], 10) : null;
};

/** Highest number in a list of numbers or numeric strings, null when none. */
export const latestNumber = (values) => {
  const numbers = values.map((v) => parseFloat(v)).filter(Number.isFinite);
  return numbers.length > 0 ? Math.max(...numbers) : null;
};

export const stripEpisodeSuffix = (title) =>
  String(title ?? '').replace(/\s*episode\s+\d+.*$/i, '').trim();
