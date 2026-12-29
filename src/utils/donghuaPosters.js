/**
 * Donghua posters. The provider's image host (anichin.moe) refuses requests
 * from other sites, so posters come from a prebuilt slug → cover map: an
 * AniList file name, or a full URL for titles AniList does not have. Refresh
 * it with `npm run posters`.
 */
const COVER_BASE = 'https://s4.anilist.co/file/anilistcdn/media/anime/cover/medium/';

let pending = null;

/** The map lives in its own chunk, fetched on first use. */
export const loadDonghuaPosters = () => {
  pending ??= import('../data/donghuaPosters.json').then(
    (module) => module.default,
    () => { pending = null; return {}; },
  );
  return pending;
};

export const donghuaPosterUrl = (posters, slug) => {
  if (!Object.hasOwn(posters, slug ?? '')) return null;
  const cover = posters[slug];
  return cover.startsWith('https://') ? cover : COVER_BASE + cover;
};

/**
 * Swap posters throughout a donghua API answer without touching the cached
 * original. `slug` names the item itself on detail answers, which lack one.
 */
export const applyDonghuaPosters = (body, posters, slug) => {
  if (!body || typeof body !== 'object') return body;
  const swap = (item, key = item?.slug) => {
    const poster = donghuaPosterUrl(posters, key);
    return poster ? { ...item, poster } : item;
  };
  const out = { ...swap(body, slug) };
  for (const [key, value] of Object.entries(out)) {
    if (Array.isArray(value)) out[key] = value.map((item) => (item?.poster ? swap(item) : item));
  }
  if (out.donghua_details) out.donghua_details = swap(out.donghua_details);
  return out;
};
