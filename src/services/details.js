import { normalizeKey } from '../utils/animeUtils.js';
import { animeAPI, APIError } from './api.js';

export const ANIME_PROVIDERS = [
  { id: 'otakudesu', label: 'Otakudesu', fetchDetail: animeAPI.getAnimeDetail, fetchEpisode: animeAPI.getEpisodeDetail },
  { id: 'animekompi', label: 'Animekompi', fetchDetail: animeAPI.getAnimeDetailKompi, fetchEpisode: animeAPI.getEpisodeDetailKompi },
  { id: 'stream', label: 'Stream', fetchDetail: animeAPI.getAnimeDetailStream, fetchEpisode: animeAPI.getEpisodeDetailStream },
  { id: 'samehadaku', label: 'Samehadaku', fetchDetail: animeAPI.getAnimeDetailSamehadaku, fetchEpisode: animeAPI.getEpisodeDetailSamehadaku },
];
export const providerById = (id) => ANIME_PROVIDERS.find((p) => p.id === id);

/** Sources a visitor can choose between. Only Animekompi carries donghua too. */
const DONGHUA_SOURCES = [{ id: 'donghua', label: 'Anichin' }, providerById('animekompi')];
export const sourcesFor = (provider) => (provider === 'donghua' ? DONGHUA_SOURCES : ANIME_PROVIDERS);

/**
 * Detail of an anime, asking the preferred provider first. Resolves to null
 * when no provider knows it; throws when a provider could not be asked.
 */
export const findAnime = async (animeId, preferred, options) => {
  const first = providerById(preferred) ?? ANIME_PROVIDERS[0];
  let failure = null;
  for (const provider of [first, ...ANIME_PROVIDERS.filter((p) => p !== first)]) {
    try {
      const anime = (await provider.fetchDetail(animeId, options))?.data;
      // Some providers answer unknown slugs with an empty shell.
      if (anime?.title) return { anime, provider: provider.id };
    } catch (err) {
      if (options?.signal?.aborted) throw err;
      if (!(err instanceof APIError && err.statusCode === 404)) failure ??= err;
    }
  }
  if (failure) throw failure;
  return null;
};

const slugify = (text) => text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/** Similar anime: the provider's own picks, else titles sharing the first genre. */
export const similarAnime = async (anime, provider, options) => {
  let items = anime.recommendedAnimeList ?? [];
  let source = provider;
  const genre = anime.genreList?.[0];
  if (items.length === 0 && genre) {
    source = provider === 'samehadaku' ? 'samehadaku' : 'otakudesu';
    const res = await animeAPI.getAnimeByGenre(genre.genreId ?? slugify(genre.title), source, options);
    items = res?.data?.animeList ?? [];
  }
  const self = normalizeKey(anime);
  return items.filter((item) => normalizeKey(item) !== self).map((item) => ({ ...item, provider: source }));
};
