import { fetchJSON } from './http.js';
import { parseEpisodeNumber } from '../utils/episode.js';
import { parseChapterNum } from '../utils/komikHistory.js';
import { applyDonghuaPosters, loadDonghuaPosters } from '../utils/donghuaPosters.js';

export { APIError } from './http.js';

const ROOT = 'https://www.sankavollerei.web.id';
const PRIORITY = { priority: true };
const enc = encodeURIComponent;

// ═══════════════════════════════════════════════════════
// ANIME & DONGHUA
// ═══════════════════════════════════════════════════════
const anime = (path, options) => fetchJSON(`${ROOT}/anime${path}`, options);

const donghua = async (path, options, slug) => {
  const [body, posters] = await Promise.all([anime(`/donghua${path}`, options), loadDonghuaPosters()]);
  return applyDonghuaPosters(body, posters, slug);
};

// Stream speaks its own dialect (`episodes[].eps_slug`, string genres, string
// synopsis). Translate to the Otakudesu/Samehadaku shape every page reads.
export const normalizeStreamDetail = (payload) => {
  const d = payload?.data;
  if (!d || typeof d !== 'object') return payload;
  const episodeList = (Array.isArray(d.episodes) ? d.episodes : []).map((ep) => ({
    title: String(ep.eps_title ?? '').replace(/\s+/g, ' ').trim(),
    eps: parseEpisodeNumber(ep.eps_title) ?? parseEpisodeNumber(ep.eps_slug),
    episodeId: ep.eps_slug,
  })).filter((ep) => ep.episodeId);
  return {
    ...payload,
    data: {
      ...d,
      episodes: episodeList.length,
      episodeList,
      genreList: (Array.isArray(d.genres) ? d.genres : []).map((title) => ({ title })),
      synopsis: { paragraphs: d.synopsis ? [d.synopsis] : [] },
    },
  };
};

// Animekompi: `episodes[].slug`, genres as { name, slug }, ISO dates. Batch
// archives sit in the episode list as number 0.
const kompiDate = (value) => {
  const date = new Date(value ?? NaN);
  return Number.isNaN(date.getTime()) ? null
    : date.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Jakarta' });
};
export const normalizeKompiEpisodes = (list) => (Array.isArray(list) ? list : [])
  .filter((ep) => ep?.slug && !/\bbatch\b/i.test(`${ep.title ?? ''} ${ep.slug}`))
  .map((ep) => ({
    title: ep.title || `Episode ${ep.num ?? ep.number}`,
    eps: ep.num ?? ep.number,
    date: kompiDate(ep.date),
    episodeId: ep.slug,
  }));

export const normalizeKompiDetail = (payload) => {
  const d = payload?.data;
  if (!d?.title) return payload;
  const episodeList = normalizeKompiEpisodes(d.episodes);
  return {
    ...payload,
    data: {
      title: d.title,
      japanese: d.alter_title,
      poster: d.poster,
      score: d.rating,
      type: d.type,
      status: d.status,
      duration: d.duration,
      aired: [d.season, d.year].filter(Boolean).join(' '),
      studios: d.studio,
      episodes: episodeList.length,
      episodeList,
      genreList: (Array.isArray(d.genres) ? d.genres : []).map((g) => ({ title: g.name })),
      synopsis: { paragraphs: d.synopsis ? [d.synopsis] : [] },
    },
  };
};

export const normalizeKompiSearch = (payload) => ({
  ...payload,
  data: {
    animeList: (Array.isArray(payload?.data) ? payload.data : []).filter((a) => a?.slug).map((a) => ({
      animeId: a.slug,
      title: a.title,
      poster: a.poster,
      score: a.rating,
      provider: 'animekompi',
      isDonghua: (a.genres ?? []).some((g) => g.slug === 'donghua'),
    })),
  },
});

// The full title list marks airing shows inside the title itself.
export const normalizeTitleList = (payload) => ({
  ...payload,
  data: {
    ...payload?.data,
    list: (payload?.data?.list ?? []).map((group) => ({
      ...group,
      animeList: (group.animeList ?? []).map((a) => ({ ...a, title: String(a.title ?? '').replace(/\s*On-Going$/i, '') })),
    })),
  },
});

const SEARCH_PATH = {
  otakudesu: (q) => `/search/${enc(q)}`,
  samehadaku: (q) => `/samehadaku/search?q=${enc(q)}`,
  stream: (q) => `/stream/search/${enc(q)}`,
  animekompi: (q) => `/animekompi/search?q=${enc(q)}`,
  donghua: (q) => `/search/${enc(q)}`,
};

const GENRE_LIST_PATH = { otakudesu: '/genre', samehadaku: '/samehadaku/genres' };

export const animeAPI = {
  // Otakudesu (default provider)
  getHome: (o) => anime('/home', o),
  getSchedule: (o) => anime('/schedule', o),
  getOngoing: (page = 1, o) => anime(`/ongoing-anime?page=${page}`, o),
  getCompleted: (page = 1, o) => anime(`/complete-anime?page=${page}`, o),
  getUnlimited: async (o) => normalizeTitleList(await anime('/unlimited', o)),
  getAnimeDetail: (slug, o) => anime(`/anime/${enc(slug)}`, o),
  getEpisodeDetail: (slug) => anime(`/episode/${enc(slug)}`, PRIORITY),
  getBatch: (slug, o) => anime(`/batch/${enc(slug)}`, o),

  // Samehadaku
  getScheduleSamehadaku: (o) => anime('/samehadaku/schedule', o),
  getOngoingSamehadaku: (page = 1, o) => anime(`/samehadaku/ongoing${page > 1 ? `?page=${page}` : ''}`, o),
  getCompletedSamehadaku: (page = 1, o) => anime(`/samehadaku/completed${page > 1 ? `?page=${page}` : ''}`, o),
  getListSamehadaku: (o) => anime('/samehadaku/list', o),
  getAnimeDetailSamehadaku: (id, o) => anime(`/samehadaku/anime/${enc(id)}`, o),
  getEpisodeDetailSamehadaku: (id) => anime(`/samehadaku/episode/${enc(id)}`, PRIORITY),

  // Stream (Anime Indo)
  getAnimeDetailStream: async (slug, o) => normalizeStreamDetail(await anime(`/stream/anime/${enc(slug)}`, o)),
  getEpisodeDetailStream: (slug) => anime(`/stream/episode/${enc(slug)}`, PRIORITY),

  // Animekompi (anime and donghua)
  getAnimeDetailKompi: async (slug, o) => normalizeKompiDetail(await anime(`/animekompi/detail/${enc(slug)}`, o)),
  getEpisodeDetailKompi: (slug) => anime(`/animekompi/episode/${enc(slug)}`, PRIORITY),

  // Cross-provider
  search: async (keyword, provider = 'otakudesu', o) => {
    const body = await (provider === 'donghua' ? donghua : anime)(SEARCH_PATH[provider](keyword), o);
    return provider === 'animekompi' ? normalizeKompiSearch(body) : body;
  },
  getGenres: (provider = 'otakudesu', o) => anime(GENRE_LIST_PATH[provider], o),
  getAnimeByGenre: (id, provider = 'otakudesu', o) => anime(`${GENRE_LIST_PATH[provider]}/${enc(id)}`, o),

  // Resolve one server entry to a playable URL through its OWN provider
  // endpoint (never cross-call). Inline-URL entries (stream, animekompi,
  // donghua) need no /server call and play directly. Returns the URL or null.
  resolveServerUrl: async (provider, server) => {
    if (server?.url) return server.url;
    const href = String(server?.href || '');
    const sid = server?.serverId || href.split('/').filter(Boolean).pop();
    if (!sid) return null;
    const base = provider === 'samehadaku' || href.includes('/samehadaku/server/') ? '/samehadaku' : '';
    const res = await anime(`${base}/server/${sid}`, PRIORITY);
    return res?.data?.url || res?.url || null;
  },

  // Donghua
  getDonghuaOngoing: (page = 1, o) => donghua(`/ongoing/${page}`, o),
  getDonghuaCompleted: (page = 1, o) => donghua(`/completed/${page}`, o),
  getDonghuaDetail: (slug, o) => donghua(`/detail/${enc(slug)}`, o, slug),
  getDonghuaEpisode: (slug) => donghua(`/episode/${enc(slug)}`, PRIORITY),
  getDonghuaGenres: (o) => donghua('/genres', o),
  getDonghuaByGenre: (slug, page = 1, o) => donghua(`/genres/${enc(slug)}/${page}`, o),
  getDonghuaAZList: (letter, page = 1, o) => donghua(`/az-list/${enc(letter)}/${page}`, o),
};

// ═══════════════════════════════════════════════════════
// KOMIK — bacakomik provider, base path /comic/bacakomik.
// List endpoints share { komikList: [...], hasNextPage, currentPage }.
// Detail chapters are newest-first.
// ═══════════════════════════════════════════════════════
const comic = (path, options) => fetchJSON(`${ROOT}/comic/bacakomik${path}`, options);

// Upstream leaks full source URLs where a slug belongs
// ("https:/bacakomik.cx/nano-machine-chapter-2/"). Keep the last segment only.
export const slugFromUrl = (value) =>
  String(value ?? '').split(/[?#]/)[0].split('/').filter(Boolean).pop() ?? '';

const TYPE_LABEL = { manga: 'Manga', manhwa: 'Manhwa', manhua: 'Manhua' };
const typeLabel = (type) => TYPE_LABEL[String(type ?? '').toLowerCase()] ?? (type || null);

const normalizeComicItem = (item) => {
  const slug = slugFromUrl(item?.slug);
  if (!slug) return null;
  return {
    slug,
    title: item.title || slug,
    poster: item.cover || item.poster || item.image || '',
    chapter: item.chapter || null,
    date: item.date || null,
    type: typeLabel(item.type),
    rating: item.rating || null,
  };
};

export const normalizeComicPage = (data) => ({
  items: (data?.komikList ?? []).map(normalizeComicItem).filter(Boolean),
  hasMore: Boolean(data?.hasNextPage),
});

const comicPage = async (path, options) => normalizeComicPage(await comic(path, options));

// Genres that sexualize minors are never offered for browsing.
const BLOCKED_GENRES = /loli|shota/i;

export const normalizeComicDetail = (data) => {
  const d = data?.detail ?? {};
  return {
    title: d.title || 'Tanpa judul',
    cover: d.cover || '',
    rating: d.rating || null,
    otherTitle: d.otherTitle || '',
    status: d.status || null,
    type: typeLabel(d.type) ?? 'Komik',
    author: d.author || null,
    artist: d.artist || null,
    release: d.release || null,
    series: d.series || null,
    reader: d.reader || null,
    synopsis: d.synopsis || '',
    genres: (d.genres ?? [])
      .map((g) => ({ slug: slugFromUrl(g.slug), title: g.title || g.slug }))
      .filter((g) => g.title && !BLOCKED_GENRES.test(g.title)),
    chapters: (d.chapters ?? []).map((ch) => {
      const slug = slugFromUrl(ch.slug);
      const number = parseChapterNum(slug);
      return { slug, number, title: ch.title || (number ? `Chapter ${number}` : slug), date: ch.date || null };
    }).filter((ch) => ch.slug),
  };
};

export const normalizeComicChapter = (data) => ({
  title: data?.title || '',
  images: (data?.images ?? []).filter((u) => typeof u === 'string' && u),
  navigation: {
    prev: slugFromUrl(data?.navigation?.prev) || null,
    next: slugFromUrl(data?.navigation?.next) || null,
  },
});

export const comicAPI = {
  getComicTerbaru: (page = 1, o) => comicPage(`/latest${page > 1 ? `?page=${page}` : ''}`, o),
  getComicPopuler: (o) => comicPage('/populer', o),
  getComicTop: (o) => comicPage('/top', o),
  getComicRecommendations: (o) => comicPage('/recomen', o),
  getComicBerwarna: (page = 1, o) => comicPage(`/komikberwarna/${page}`, o),
  getComicByType: (type, page = 1, o) => comicPage(`/only/${enc(type)}?page=${page}`, o),
  getComicByGenre: (slug, page = 1, o) => comicPage(`/genre/${enc(slug)}?page=${page}`, o),
  searchComics: (query, { page = 1, ...o } = {}) => comicPage(`/search/${enc(query.trim())}?page=${page}`, o),

  getComicGenres: async (o) => {
    const data = await comic('/genres', o);
    return (data?.genres ?? [])
      .map((g) => ({ slug: slugFromUrl(g.slug), title: g.title || g.slug }))
      .filter((g) => g.slug && !BLOCKED_GENRES.test(g.title));
  },

  getComicDetail: async (slug, o) => normalizeComicDetail(await comic(`/detail/${enc(slug)}`, o)),

  // Histories saved while the site used Westmanga carry a
  // "-bahasa-indonesia" suffix; the same chapter exists here without it.
  getComicChapter: async (chapterSlug, o) => normalizeComicChapter(
    await comic(`/chapter/${enc(String(chapterSlug).replace(/-bahasa-indonesia$/i, ''))}`, { ...o, priority: true }),
  ),
};
