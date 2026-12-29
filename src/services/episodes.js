import { normalizeKey } from '../utils/animeUtils.js';
import { refusesEmbedding } from '../utils/embeds.js';
import { episodeNumberOf, parseEpisodeNumber, stripEpisodeSuffix } from '../utils/episode.js';
import { isJunkTitle } from '../utils/historyFactory.js';
import { animeAPI, normalizeKompiEpisodes } from './api.js';
import { ANIME_PROVIDERS, providerById } from './details.js';

/**
 * One episode, whichever provider it came from:
 * { id, provider, title, number, animeId, animeTitle, poster, defaultUrl,
 *   qualities: [{ title, servers: [{ title, provider, url?, serverId?, href? }] }],
 *   prevId, nextId, detail?, donghuaEpisodes? }
 * Otakudesu and Samehadaku servers carry an id that their own /server endpoint
 * resolves; the others carry the URL itself. `detail` is set when the episode
 * answer makes a separate detail request unnecessary.
 */
const inlineServers = (list, provider, urlOf, titleOf) => {
  const servers = (Array.isArray(list) ? list : [])
    .map((s) => ({ title: titleOf(s) || 'Server', url: urlOf(s), provider }))
    .filter((s) => s.url);
  return servers.length > 0 ? [{ title: 'Streaming', servers }] : [];
};

const groupByQuality = (servers) => {
  const byQuality = new Map();
  for (const s of servers) {
    const quality = s.quality || s.resolution || 'Default';
    byQuality.set(quality, [...(byQuality.get(quality) ?? []), s]);
  }
  return [...byQuality].map(([title, serverList]) => ({ title, serverList }));
};

const normalizeKompi = (id, d) => {
  if (!d || typeof d !== 'object') return null;
  const provider = 'animekompi';
  // Labels arrive with leftovers like "Rumble [Setting DNS".
  const label = (s) => String(s.name ?? '').replace(/\s*\[.*$/, '').trim();
  const mirrors = (Array.isArray(d.mirrors) ? d.mirrors : []).filter((s) => s?.url && !refusesEmbedding(s.url));
  const qualities = inlineServers(mirrors, provider, (s) => s.url, label);
  const servers = qualities[0]?.servers ?? [];
  const animeTitle = d.anime_title || stripEpisodeSuffix(d.title) || id;
  const poster = d.anime?.poster || '';
  return {
    id,
    provider,
    title: d.title || id,
    number: parseEpisodeNumber(d.title) ?? episodeNumberOf({ number: d.episode }) ?? parseEpisodeNumber(id),
    animeId: d.anime_slug || id,
    animeTitle,
    poster,
    qualities,
    defaultUrl: (servers.find((s) => s.url === d.default_iframe) ?? servers[0])?.url ?? '',
    prevId: d.prev_episode || null,
    nextId: d.next_episode || null,
    detail: { title: animeTitle, poster, episodeList: normalizeKompiEpisodes(d.episode_list) },
  };
};

const normalizeAnime = (provider, id, d) => {
  if (!d || typeof d !== 'object') return null;
  const base = {
    id,
    provider,
    title: d.title || id,
    number: parseEpisodeNumber(d.title) ?? parseEpisodeNumber(id),
    animeId: d.animeId || id,
    animeTitle: stripEpisodeSuffix(d.title) || id,
    poster: d.poster || '',
  };
  if (provider === 'stream') {
    const qualities = inlineServers(d.stream_links, provider, (s) => s.url, (s) => s.server);
    return {
      ...base,
      qualities,
      defaultUrl: qualities[0]?.servers[0].url ?? '',
      prevId: d.prev_slug || null,
      nextId: d.next_slug || null,
    };
  }
  let raw = d.server?.qualities ?? [];
  if (raw.length === 0 && Array.isArray(d.servers)) raw = groupByQuality(d.servers);
  if (raw.length === 0 && Array.isArray(d.stream_links)) raw = [{ title: 'Streaming', serverList: d.stream_links }];
  return {
    ...base,
    qualities: raw.map((q) => ({
      title: !q.title || q.title === 'unknown' ? 'Lainnya' : q.title,
      servers: (q.serverList ?? []).map((s) => ({
        title: s.title || s.name || s.server || 'Server',
        serverId: s.serverId || s.id || null,
        href: s.href || null,
        url: s.url || null,
        provider,
      })).filter((s) => s.url || s.serverId || s.href),
    })).filter((q) => q.servers.length > 0),
    defaultUrl: d.defaultStreamingUrl || '',
    prevId: d.prevEpisode?.episodeId ?? null,
    nextId: d.nextEpisode?.episodeId ?? null,
  };
};

const normalizeDonghua = (id, d) => {
  // Unknown slugs are answered with a tutorial post without servers.
  const qualities = inlineServers(d?.streaming?.servers, 'donghua', (s) => s.url, (s) => s.name);
  if (qualities.length === 0 || isJunkTitle(d.episode)) return null;
  const details = d.donghua_details ?? {};
  return {
    id,
    provider: 'donghua',
    title: d.episode || id,
    number: parseEpisodeNumber(d.episode) ?? parseEpisodeNumber(id),
    animeId: details.slug || id,
    animeTitle: details.title || stripEpisodeSuffix(d.episode) || id,
    poster: details.poster || '',
    qualities,
    defaultUrl: d.streaming.main_url?.url || '',
    prevId: d.navigation?.previous_episode?.slug ?? null,
    nextId: d.navigation?.next_episode?.slug ?? null,
    donghuaEpisodes: d.episodes_list ?? [],
  };
};

export const normalizeEpisode = (provider, id, body) => {
  if (provider === 'donghua') return normalizeDonghua(id, body);
  if (provider === 'animekompi') return normalizeKompi(id, body?.data);
  return normalizeAnime(provider, id, body?.data);
};

const isPlayable = (episode) => Boolean(episode && (episode.defaultUrl || episode.qualities.length > 0));
const ANIME_IDS = ANIME_PROVIDERS.map((p) => p.id);

/**
 * Providers to ask, in order. An anime hint never reaches the donghua endpoint:
 * its stub answers could win over the real episode. Of the others only
 * Animekompi names episodes the way the donghua provider does.
 */
export const providerOrder = (episodeId, hint) => {
  if (ANIME_IDS.includes(hint)) return [hint, ...ANIME_IDS.filter((p) => p !== hint)];
  if (hint === 'donghua' || /-subtitle-indonesia$/.test(episodeId)) return ['donghua', 'animekompi'];
  return ANIME_IDS;
};

const fetchEpisode = async (provider, id) => {
  const load = provider === 'donghua' ? animeAPI.getDonghuaEpisode : providerById(provider).fetchEpisode;
  const episode = normalizeEpisode(provider, id, await load(id));
  return isPlayable(episode) ? episode : null;
};

export const loadEpisode = async (episodeId, hint) => {
  let failure = null;
  for (const provider of providerOrder(episodeId, hint)) {
    try {
      const episode = await fetchEpisode(provider, episodeId);
      if (episode) return episode;
    } catch (err) {
      // The id belongs to the hinted provider. While that one is down, the
      // others would only answer an id they do not know, at the cost of more
      // requests and the real reason.
      if (err.statusCode === 429 || (provider === hint && err.statusCode !== 404)) throw err;
      if (!failure || failure.statusCode === 404) failure = err;
    }
  }
  throw failure ?? new Error('Episode tidak ditemukan.');
};

// ── Same episode on another provider ──
const STOPWORDS = new Set(['sub', 'indo', 'subtitle', 'indonesia', 'tv']);
const titleTokens = (title) => normalizeKey({ title })
  .replace(/[^a-z0-9\s]/g, ' ')
  .split(/\s+/)
  .filter((t) => t && !STOPWORDS.has(t));

/** Share of common words, 0 to 1. Tolerates "Part"/"Cour"/"Season" naming. */
export const titleMatchScore = (query, candidate) => {
  const q = titleTokens(query);
  const c = new Set(titleTokens(candidate));
  if (q.length === 0 || c.size === 0) return 0;
  return q.filter((t) => c.has(t)).length / Math.max(q.length, c.size);
};

export const searchTitles = async (query, provider, options) => {
  const data = (await animeAPI.search(query, provider, options))?.data;
  return provider === 'stream' ? (Array.isArray(data) ? data : []) : data?.animeList ?? [];
};

/** Episode id on `target`. Throws a message meant for the visitor. */
export const findSameEpisode = async (target, { title, number }) => {
  const { label, fetchDetail } = providerById(target);
  if (number == null) throw new Error('Nomor episode tidak dikenali, jadi tidak bisa pindah sumber.');

  let items = await searchTitles(title, target);
  // "sakamoto days part 2" finds nothing where "sakamoto days" does. Three
  // shorter tries at most: a long title must not eat the request limit.
  const words = titleTokens(title);
  const lengths = new Set([words.length - 1, Math.ceil(words.length / 2), 2]);
  for (const n of lengths) {
    if (items.length > 0) break;
    if (n >= 2 && n < words.length) items = await searchTitles(words.slice(0, n).join(' '), target);
  }
  const [best] = items
    .map((item) => ({ id: item.slug ?? item.animeId, score: titleMatchScore(title, item.title) }))
    .filter((m) => m.id && m.score >= 0.4)
    .sort((a, b) => b.score - a.score);
  if (!best) throw new Error(`Judul ini tidak ada di ${label}.`);

  const list = (await fetchDetail(best.id))?.data?.episodeList ?? [];
  const match = list.find((ep) => episodeNumberOf(ep) === number);
  if (!match?.episodeId) throw new Error(`Episode ${number} tidak ada di ${label}.`);
  // Provider data mixes up slugs, so open the episode before going there.
  const check = await fetchEpisode(target, match.episodeId).catch(() => null);
  if (!check) throw new Error(`Episode ${number} tidak bisa dibuka di ${label}.`);
  if (check.number != null && check.number !== number) throw new Error(`Episode di ${label} tidak cocok.`);
  return match.episodeId;
};
