import { useEffect, useState, useCallback, useRef } from 'react';
import { useParams, Link, useNavigate, useLocation, useSearchParams } from 'react-router-dom';
import { animeAPI } from '../services/api';
import { addToWatchHistory, updateWatchProgress, getWatchProgress } from '../utils/watchHistory';
import { addDonghuaHistory, updateDonghuaProgress, getDonghuaProgress } from '../utils/donghuaHistory';
import { isJunkHistoryEntry, isJunkTitle } from '../utils/historyFactory';
import { normalizeKey } from '../utils/animeUtils';
import { createPlayer } from '@videojs/react';
import { VideoSkin, Video, videoFeatures } from '@videojs/react/video';
import '@videojs/react/video/skin.css';
import WatchLoading from './WatchLoading';
import EmbedPlayer from './EmbedPlayer';
import Icon from './Icon';

const isDev = typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.DEV;
const devWarn = (...args) => { if (isDev) console.warn(...args); };
const devLog = (...args) => { if (isDev) console.log(...args); };
const Player = createPlayer({ features: videoFeatures });

// Streaming URLs from the API (desustream, vidhide, filedon, ...) are HTML
// embed pages, NOT direct video files. Feeding them to <video>/Video.js
// always errors. Only .mp4/.m3u8/.webm (or blob:) may use the native player;
// everything else must render as an iframe immediately instead of failing
// through 3 video-error retries first.
// Halaman embed desustream (label server odstream/ondesuhd/updesu) diblokir
// untuk iframe lintas domain, jadi diproksi lewat /api/desustream-page
// (same-origin, header pemblokir dibuang) supaya main di dalam player kita
// dengan IP penonton sendiri.
const toProxiedDesustreamUrl = (url) =>
  `/api/desustream-page?url=${encodeURIComponent(url)}`;
const isDirectVideoUrl = (url) => {
  if (!url || typeof url !== 'string') return false;
  if (url.startsWith('blob:')) return true;
  // URL proksi halaman same-origin selalu berupa HTML, jadi selalu iframe.
  if (url.startsWith('/api/desustream-page')) return false;
  const clean = url.split('?')[0].split('#')[0].toLowerCase();
  return /\.(mp4|m3u8|webm|mkv|ogv|mov)$/.test(clean);
};
// Hosts verified (2026-09-26) to send `frame-ancestors` limited to
// otakudesu/desustream domains, so their embeds can NEVER render inside an
// iframe on our domain. Blocked URLs play through the /api/desustream-page
// same-origin proxy instead (headers stripped, viewer IP preserved).
const BLOCKED_EMBED_HOSTS = ['desustream.com', 'desustream.net', 'desustream.info', 'desustream.me'];
const isBlockedEmbedUrl = (url) => {
  try {
    const host = new URL(url).hostname.toLowerCase();
    return BLOCKED_EMBED_HOSTS.some((h) => host === h || host.endsWith(`.${h}`));
  } catch {
    return false;
  }
};

const WATCH_PROVIDERS = ['otakudesu', 'samehadaku', 'stream', 'donghua'];

// Normalize any provider episode payload to one server model:
// { ...raw, provider, defaultStreamingUrl, server: { qualities: [
//   { title, serverList: [{ title, serverId, href, url, provider }] }] } }
// Otakudesu/Samehadaku entries carry serverId/href and resolve via their
// OWN /server/:id endpoint; Stream/Donghua carry inline URLs and play
// directly (no /server call, never cross-call providers).
const normalizeProviderEpisode = (provider, payload) => {
  if (!payload || typeof payload !== 'object') return null;
  if (provider === 'stream') {
    const links = (Array.isArray(payload.stream_links) ? payload.stream_links : [])
      .map((l) => ({ title: l.server || 'Server', url: l.url, provider: 'stream' }))
      .filter((s) => s.url);
    return {
      ...payload,
      provider: 'stream',
      defaultStreamingUrl: links[0]?.url || '',
      server: { qualities: links.length ? [{ title: 'Streaming', serverList: links }] : [] },
      navigation: {
        previous_episode: payload.prev_slug ? { slug: payload.prev_slug } : null,
        next_episode: payload.next_slug ? { slug: payload.next_slug } : null,
      },
    };
  }
  if (provider === 'samehadaku' || provider === 'otakudesu') {
    let qualities = Array.isArray(payload.server?.qualities) ? payload.server.qualities : [];
    if (qualities.length === 0 && Array.isArray(payload.servers)) {
      const qm = new Map();
      payload.servers.forEach((s) => {
        const q = s.quality || s.resolution || 'Default';
        if (!qm.has(q)) qm.set(q, []);
        qm.get(q).push(s);
      });
      qualities = Array.from(qm.entries()).map(([q, sl]) => ({ title: q, serverList: sl }));
    }
    if (qualities.length === 0 && Array.isArray(payload.stream_links)) {
      qualities = [{ title: 'Streaming', serverList: payload.stream_links }];
    }
    const serverList = qualities
      .map((q) => ({
        title: q.title || 'Default',
        serverList: (Array.isArray(q.serverList) ? q.serverList : [])
          .map((s) => ({
            title: s.title || s.name || s.server || 'Server',
            serverId: s.serverId || s.id || null,
            href: s.href || null,
            url: s.url || null,
            provider,
          }))
          .filter((s) => s.url || s.serverId || s.href),
      }))
      .filter((q) => q.serverList.length > 0);
    return { ...payload, provider, server: { qualities: serverList } };
  }
  return null;
};

// ── Cross-provider episode mapping (provider switcher) ──
// Episode slugs are provider-specific, so switching provider means:
// title + episode number → search on target → best title match → detail →
// same episode number. Used only on explicit user switch.
const ANIME_PROVIDERS = [
  { id: 'otakudesu', label: 'Otakudesu' },
  { id: 'samehadaku', label: 'Samehadaku' },
  { id: 'stream', label: 'Stream' },
  { id: 'donghua', label: 'Donghua' },
];

const parseEpisodeNumber = (title) => {
  if (typeof title === 'number') return title;
  // Strict: "Episode 12" / "Ep 12" / "Eps.12". NEVER loose first-digits.
  // anime names like "Lv999", "Kaiju No. 8", "Season 1" would poison it.
  const m = String(title || '').match(/e?p(?:isode)?s?\.?\s*(\d+)/i);
  return m ? parseInt(m[1], 10) : null;
};

const stripEpisodeSuffix = (title) =>
  String(title || '').replace(/\s*episode\s+\d+.*$/i, '').trim();

const TITLE_STOPWORDS = new Set(['sub', 'indo', 'subtitle', 'indonesia', 'tv']);
const titleTokens = (s) =>
  normalizeKey({ title: s }).replace(/[^a-z0-9\s]/g, ' ').split(/\s+/)
    .filter((t) => t && !TITLE_STOPWORDS.has(t));

// Token-overlap score in [0,1]; tolerant to Part/Cour/Season naming diffs.
const titleMatchScore = (query, candidate) => {
  const q = titleTokens(query);
  const c = new Set(titleTokens(candidate));
  if (q.length === 0 || c.size === 0) return 0;
  const hit = q.filter((t) => c.has(t)).length;
  return hit / Math.max(q.length, c.size);
};

const Watch = () => {
  const { episodeId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const [episodeData, setEpisodeData] = useState(null);
  const [animeData, setAnimeData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selectedQuality, setSelectedQuality] = useState('480p');
  const [selectedServer, setSelectedServer] = useState(null);
  const [videoUrl, setVideoUrl] = useState('');
  const [switching, setSwitching] = useState(false);
  const [switchLabel, setSwitchLabel] = useState('');
  const [videoFailed, setVideoFailed] = useState(false);
  const [playerNonce, setPlayerNonce] = useState(0);
  const [activeProvider, setActiveProvider] = useState(null);
  const [searchParams] = useSearchParams();
  const providerHint = String(searchParams.get('provider') || '').toLowerCase();
  const [needsPick, setNeedsPick] = useState(false);
  const [providerError, setProviderError] = useState(null);
  const videoElRef = useRef(null);
  const isDonghuaRef = useRef(false);
  const saveTimerRef = useRef(null);
  const resolvedRef = useRef(null);
  const deadHandledRef = useRef(null);

  const saveProgress = useCallback(() => {
    if (!episodeId) return;
    const vid = videoElRef.current;
    if (vid && vid.currentTime > 5) {
      if (isDonghuaRef.current) updateDonghuaProgress(episodeId, vid.currentTime, vid.duration);
      else updateWatchProgress(episodeId, vid.currentTime, vid.duration);
    }
  }, [episodeId]);

  useEffect(() => {
    const onUnload = () => saveProgress();
    window.addEventListener('beforeunload', onUnload);
    return () => {
      window.removeEventListener('beforeunload', onUnload);
      saveProgress();
    };
  }, [saveProgress]);

  useEffect(() => {
    let cancelled = false;

    // Same-episode ?provider= change refetches with the new hint first; the
    // URL sync after a successful fetch matches the stored key, so the fetch
    // never refetches on its own sync.
    const hintForFetch = providerHint || String(location.state?.provider || '').toLowerCase();
    const resolved = resolvedRef.current;
    if (resolved && resolved.episodeId === episodeId && resolved.provider === hintForFetch) return;

    setEpisodeData(null);
    setAnimeData(null);
    setVideoUrl('');
    setError(null);
    setProviderError(null);
    setActiveProvider(null);
    setNeedsPick(false);
    setLoading(true);
    setVideoFailed(false);
    setSwitching(false);

    const fetchEpisodeData = async () => {
      try {
        const urlProvider = hintForFetch;
        const hintProvider = WATCH_PROVIDERS.includes(urlProvider) ? urlProvider : null;
        const fetchers = {
          donghua: () => animeAPI.getDonghuaEpisode(episodeId),
          otakudesu: () => animeAPI.getEpisodeDetail(episodeId),
          samehadaku: () => animeAPI.getEpisodeDetailSamehadaku(episodeId),
          stream: () => animeAPI.getEpisodeDetailStream(episodeId),
        };
        const baseOrder = ['donghua', 'otakudesu', 'samehadaku', 'stream'];
        const animeOrder = ['otakudesu', 'samehadaku', 'stream'];
        let providers;
        if (hintProvider === 'donghua') {
          // Explicit donghua hint: donghua endpoint first, anime as fallback.
          providers = baseOrder;
        } else if (hintProvider) {
          // Anime hint (?provider=otakudesu/...): stay inside anime
          // providers so a donghua stub can never win an anime episode.
          providers = [hintProvider, ...animeOrder.filter((p) => p !== hintProvider)];
        } else if (/-subtitle-indonesia$/.test(episodeId || '')) {
          // Donghua-style slug, donghua endpoint first (default order).
          providers = baseOrder;
        } else {
          // Anime-style slug with no hint: anime providers only, the
          // donghua endpoint is never probed for anime episodes.
          providers = animeOrder;
        }

        let data = null, usedProvider = null, lastError = null;
        for (const name of providers) {
          if (cancelled) return;
          try {
            const result = await fetchers[name]();
            if (name === 'donghua') {
              // Donghua endpoint returns a junk stub (empty servers, tutorial
              // title) for non-donghua slugs`[]` is truthy, so validate it
              // strictly, otherwise every anime episode dies here.
              const dServers = result?.streaming?.servers;
              if (!Array.isArray(dServers) || dServers.length === 0) continue;
              if (isJunkTitle(result?.episode)) continue;
              data = result; usedProvider = name; break;
            }
            // Normalize to one server model, then confirm it is playable
            // BEFORE committing (verify-before-render).
            const normalized = normalizeProviderEpisode(name, result?.data || null);
            if (normalized && (normalized.defaultStreamingUrl || normalized.server.qualities.length > 0)) {
              data = normalized; usedProvider = name; break;
            }
          } catch (e) { lastError = e; }
        }
        if (cancelled) return;
        if (!data) throw new Error(lastError?.message || 'Episode tidak ditemukan.');

        if (usedProvider === 'donghua' && data.streaming) {
          if (cancelled) return;
          // (Junk/empty donghua stubs are already rejected in the provider
          // loop above so other providers still get a chance.)
          const dServers = Array.isArray(data.streaming.servers) ? data.streaming.servers : [];
          const dMainUrl = data.streaming.main_url?.url || '';
          const dList = dServers
            .map((s) => ({ title: s.name || 'Server', url: s.url || null, provider: 'donghua' }))
            .filter((s) => s.url);
          if (dList.length === 0) {
            throw new Error('Server streaming tidak tersedia untuk episode ini. Coba episode lain.');
          }
          // Embed utama terblokir (odstream/ondesuhd/updesu): mainkan lewat
          // proksi halaman same-origin agar tetap di dalam player.
          const dBlockedMain = dMainUrl && isBlockedEmbedUrl(dMainUrl);
          const dPlayUrl = dBlockedMain ? toProxiedDesustreamUrl(dMainUrl) : dMainUrl || '';
          const dNeedsPick = !dPlayUrl;
          const dd = {
            episode: data.episode,
            defaultStreamingUrl: dPlayUrl,
            server: { qualities: [{ title: 'Streaming', serverList: dList }] },
            navigation: data.navigation, donghua_details: data.donghua_details,
          };
          setEpisodeData(dd);
          setVideoUrl(dPlayUrl);
          setNeedsPick(dNeedsPick);
          setSelectedQuality('Streaming');
          setSelectedServer(dList[0]);
          if (data.donghua_details) {
            const entry = { animeId: data.donghua_details.slug, episodeId, animeTitle: data.donghua_details.title, episodeTitle: data.episode, poster: data.donghua_details.poster, provider: 'donghua' };
            // Never persist scraped non-episode posts (shortlink tutorials, etc.)
            if (!isJunkHistoryEntry(entry)) addDonghuaHistory(entry);
            isDonghuaRef.current = true;
          }
          setActiveProvider('donghua');
          resolvedRef.current = { episodeId, provider: 'donghua' };
          if (searchParams.get('provider') !== 'donghua') {
            navigate(`/watch/${episodeId}?provider=donghua`, { replace: true, state: { provider: 'donghua' } });
          }
          setLoading(false); return;
        }

        if (cancelled) return;

        const normalized = data;
        setEpisodeData(normalized);
        setActiveProvider(usedProvider);
        // Keep the provider in the URL so refresh / deep-link replays from
        // the same provider endpoint instead of re-probing.
        if (searchParams.get('provider') !== usedProvider) {
          navigate(`/watch/${episodeId}?provider=${usedProvider}`, { replace: true, state: { provider: usedProvider } });
        }
        const qualities = normalized?.server?.qualities || [];
        const defaultUrl = normalized?.defaultStreamingUrl || '';
        if (defaultUrl && !isBlockedEmbedUrl(defaultUrl)) {
          // Default server is playable, play it directly. No /server
          // resolving needed, so playback starts immediately.
          const flat = qualities.flatMap((q) => q.serverList || []);
          const match = flat.find((s) => s.url === defaultUrl) || null;
          const matchQuality = match ? qualities.find((q) => (q.serverList || []).includes(match)) : null;
          setSelectedQuality(matchQuality?.title || qualities[0]?.title || 'Streaming');
          setSelectedServer(match);
          setVideoUrl(defaultUrl);
          setNeedsPick(false);
        } else if (defaultUrl && isBlockedEmbedUrl(defaultUrl)) {
          // Embed default terblokir (odstream/ondesuhd/updesu): langsung mainkan
          // lewat proksi halaman same-origin di dalam player.
          if (qualities.length === 0) {
            throw new Error('Server streaming tidak tersedia untuk episode ini. Coba episode lain.');
          }
          if (cancelled) return;
          const proxyUrl = toProxiedDesustreamUrl(defaultUrl);
          const flat = qualities.flatMap((q) => q.serverList || []);
          setSelectedQuality(flat.length ? qualities[0]?.title || 'Streaming' : 'Streaming');
          setSelectedServer({ title: 'Otomatis', url: proxyUrl, proxied: true, provider: usedProvider });
          setVideoUrl(proxyUrl);
          setPlayerNonce((n) => n + 1);
          setNeedsPick(false);
        } else {
          // Default server is blocked or blank (e.g. desustream), do NOT
          // silently auto-play another server. Preselect the first entry and
          // let the user pick from the server list below.
          if (qualities.length === 0) {
            throw new Error('Server streaming tidak tersedia untuk episode ini. Coba episode lain.');
          }
          const first = qualities[0];
          setSelectedQuality(first?.title || 'Streaming');
          setSelectedServer(first?.serverList?.[0] || null);
          setVideoUrl('');
          setNeedsPick(true);
        }

        if (cancelled) return;

        // Best-effort anime detail (back-link/poster); history saves regardless.
        let detailForHistory = null;
        if (normalized?.animeId) {
          try {
            const detailFetcher = usedProvider === 'samehadaku'
              ? animeAPI.getAnimeDetailSamehadaku
              : usedProvider === 'stream'
                ? animeAPI.getAnimeDetailStream
                : animeAPI.getAnimeDetail;
            const animeRes = await detailFetcher(normalized.animeId);
            if (cancelled) return;
            setAnimeData(animeRes?.data || null);
            detailForHistory = animeRes?.data || null;
          } catch {
            // Ignore detail errors (e.g. cross-provider IDs)
          }
        }
        isDonghuaRef.current = false;
        setActiveProvider(usedProvider || 'otakudesu');
        resolvedRef.current = { episodeId, provider: usedProvider || 'otakudesu' };
        const animeEntry = {
          animeId: detailForHistory?.animeId || normalized?.animeId || episodeId,
          episodeId,
          animeTitle: detailForHistory?.title || stripEpisodeSuffix(normalized?.title) || episodeId,
          episodeTitle: normalized?.title || episodeId,
          poster: detailForHistory?.poster || detailForHistory?.poster_url || normalized?.poster || '',
          provider: usedProvider || 'otakudesu',
        };
        if (!isJunkHistoryEntry(animeEntry)) addToWatchHistory(animeEntry);
      } catch (err) {
        if (!cancelled) setError(err?.message ?? String(err));
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    fetchEpisodeData();
    return () => { cancelled = true; };
    // Refetch when the episode changes or the same episode's ?provider= hint
    // changes; the URL sync above matches the stored key so it never loops.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [episodeId, providerHint]);

  const retryCountRef = useRef(0);

  useEffect(() => {
    const vid = videoElRef.current;
    if (!vid) return;
    retryCountRef.current = 0;

    const doSave = (t, d) => {
      if (isDonghuaRef.current) updateDonghuaProgress(episodeId, t, d);
      else updateWatchProgress(episodeId, t, d);
    };
    const savedTime = isDonghuaRef.current ? getDonghuaProgress(episodeId) : getWatchProgress(episodeId);

    const onLoaded = () => {
      if (savedTime > 5) vid.currentTime = savedTime;
      setSwitching(false);
      retryCountRef.current = 0;
    };
    const onPause = () => {
      if (vid.currentTime > 5) doSave(vid.currentTime, vid.duration);
    };
    const onPlay = () => {
      if (!saveTimerRef.current) {
        saveTimerRef.current = setInterval(() => {
          if (vid.currentTime > 5) doSave(vid.currentTime, vid.duration);
        }, 5000);
      }
    };
    const onEnded = () => {
      if (vid.currentTime > 5) doSave(vid.currentTime, vid.duration);
    };

    const onError = () => {
      const lastPos = vid.currentTime || 0;
      devWarn(`[Watch] Video error at ${lastPos}s, retry #${retryCountRef.current + 1}`);

      if (retryCountRef.current < 3) {
        retryCountRef.current++;
        if (lastPos > 5) doSave(lastPos, vid.duration);
        setTimeout(() => {
          try {
            vid.load();
            vid.addEventListener('loadeddata', () => {
              vid.currentTime = Math.max(0, lastPos - 2);
              vid.play().catch(() => {});
            }, { once: true });
          } catch {
            // Ignore video seek errors
          }
        }, 1000);
      } else {
        devWarn('[Watch] Max retries reached, falling back to iframe');
        setVideoFailed(true);
      }
    };

    let stallTimer = null;
    const onStalled = () => {
      stallTimer = setTimeout(() => {
        if (vid.readyState < 3 && !vid.paused) {
          devWarn('[Watch] Video stalled, attempting recovery');
          const pos = vid.currentTime;
          vid.load();
          vid.addEventListener('loadeddata', () => {
            vid.currentTime = pos;
            vid.play().catch(() => {});
          }, { once: true });
        }
      }, 8000);
    };
    const onPlaying = () => {
      if (stallTimer) { clearTimeout(stallTimer); stallTimer = null; }
    };

    vid.addEventListener('loadeddata', onLoaded);
    vid.addEventListener('pause', onPause);
    vid.addEventListener('play', onPlay);
    vid.addEventListener('ended', onEnded);
    vid.addEventListener('error', onError);
    vid.addEventListener('stalled', onStalled);
    vid.addEventListener('playing', onPlaying);

    return () => {
      vid.removeEventListener('loadeddata', onLoaded);
      vid.removeEventListener('pause', onPause);
      vid.removeEventListener('play', onPlay);
      vid.removeEventListener('ended', onEnded);
      vid.removeEventListener('error', onError);
      vid.removeEventListener('stalled', onStalled);
      vid.removeEventListener('playing', onPlaying);
      if (saveTimerRef.current) { clearInterval(saveTimerRef.current); saveTimerRef.current = null; }
      if (stallTimer) clearTimeout(stallTimer);
    };
  }, [videoUrl, episodeId]);

  useEffect(() => {
    const onFullscreenChange = () => {
      try {
        if (document.fullscreenElement) {
          screen.orientation?.lock?.('landscape').catch(() => {});
        } else {
          screen.orientation?.unlock?.();
        }
      } catch {
        // Ignore orientation lock errors
      }
    };
    document.addEventListener('fullscreenchange', onFullscreenChange);
    document.addEventListener('webkitfullscreenchange', onFullscreenChange);
    return () => {
      document.removeEventListener('fullscreenchange', onFullscreenChange);
      document.removeEventListener('webkitfullscreenchange', onFullscreenChange);
      try { screen.orientation?.unlock?.(); } catch { /* ignore */ }
    };
  }, []);

  useEffect(() => {
    const adP = ['doubleclick.net', 'googlesyndication.com', 'popads.net', 'popcash.net', 'adsterra.com', 'exoclick.com'];
    const isAd = (h) => h && adP.some(d => h.toLowerCase().includes(d));
    const block = (e) => { const l = e.target.closest('a[target="_blank"]'); if (l && isAd(l.href)) { e.preventDefault(); e.stopPropagation(); } };
    const orig = window.open;
    window.open = function(u) { if (u && isAd(u)) return null; return orig.apply(this, arguments); };
    document.addEventListener('click', block, true);
    return () => { document.removeEventListener('click', block, true); window.open = orig; };
  }, []);

  useEffect(() => {
    if (!switching) return;
    const timer = setTimeout(() => setSwitching(false), 3000);
    return () => clearTimeout(timer);
  }, [videoUrl, switching]);

  // Server entries resolve through their own provider endpoint via
  // animeAPI.resolveServerUrl (never cross-call), see handleServerSelect.

  // Klik server manual: resolve HANYA server yang diklik lewat endpoint
  // provider-nya sendiri. Embed desustream yang terblokir (odstream/ondesuhd/
  // updesu) langsung main lewat proksi halaman /api/desustream-page di dalam
  // player, sama seperti server lain. Tidak perlu tab baru.
  // Server yang gagal resolve TIDAK berhenti di pesan error: otomatis coba
  // server berikutnya di kualitas yang sama (rantai fallback, tanpa klik).
  const tryResolveChain = useCallback((servers, idx, depth = 0) => {
    if (!servers || idx < 0 || idx >= servers.length || depth > servers.length) {
      setProviderError('Semua server di kualitas ini gagal dimuat. Coba kualitas lain.');
      setSwitching(false);
      return;
    }
    const server = servers[idx];
    setSelectedServer(server);
    setSwitchLabel(server.title || 'Server');
    animeAPI.resolveServerUrl(server.provider || activeProvider, server).then((url) => {
      if (url && !isBlockedEmbedUrl(url)) {
        setSelectedServer({ ...server, url });
        setVideoUrl(url);
        // Force iframe remount even when the URL is unchanged, so every
        // click visibly reloads the player instead of looking dead.
        setPlayerNonce((n) => n + 1);
        setNeedsPick(false);
        setSwitching(false);
      } else if (url) {
        // Embed terblokir (odstream/ondesuhd/updesu): mainkan lewat proksi
        // halaman same-origin di dalam player.
        const proxyUrl = toProxiedDesustreamUrl(url);
        setSelectedServer({ ...server, url: proxyUrl, proxied: true });
        setVideoUrl(proxyUrl);
        setPlayerNonce((n) => n + 1);
        setNeedsPick(false);
        setProviderError(null);
        setSwitchLabel('');
        setSwitching(false);
      } else {
        // Resolve kosong (serverId basi/mati): lanjut ke server berikutnya.
        devWarn(`[Watch] Server "${server.title}" kosong, coba berikutnya.`);
        tryResolveChain(servers, idx + 1, depth + 1);
      }
    }).catch(() => {
      devWarn(`[Watch] Server "${server.title}" error, coba berikutnya.`);
      tryResolveChain(servers, idx + 1, depth + 1);
    });
  }, [activeProvider]);

  const handleServerSelect = (server, qualityHint) => {
    if (!server || switching) return;
    saveProgress();
    setSwitching(true);
    setSwitchLabel(server.title || 'Server');
    setVideoFailed(false);
    setProviderError(null);
    setSelectedServer(server);
    const servers = episodeData?.server?.qualities?.find(q => q.title === (qualityHint || selectedQuality))?.serverList || [server];
    const key = (s) => s?.serverId || s?.href || s?.url || s?.title;
    const idx = Math.max(0, servers.findIndex((s) => key(s) === key(server)));
    tryResolveChain(servers, idx);
  };

  const handleQualityChange = (quality) => {
    setSelectedQuality(quality);
    const servers = episodeData?.server?.qualities?.find(q => q.title === quality)?.serverList;
    if (servers?.length > 0) {
      handleServerSelect(servers[0], quality);
    }
  };

  // Cross-provider switch: map current anime + episode number onto the
  // target provider (search → best title match → detail → same episode),
  // then navigate. Keeps the current player untouched on failure.
  const handleProviderSwitch = async (target) => {
    if (!target || target === activeProvider || switching) return;
    const label = ANIME_PROVIDERS.find((p) => p.id === target)?.label || target;
    const epNum = parseEpisodeNumber(episodeData?.title || episodeData?.episode);
    if (epNum == null) {
      setProviderError('Nomor episode tidak terdeteksi, tidak bisa pindah provider.');
      return;
    }
    const query = animeData?.title || stripEpisodeSuffix(episodeData?.title) || stripEpisodeSuffix(episodeData?.episode);
    if (!query) {
      setProviderError('Judul anime tidak diketahui, tidak bisa pindah provider.');
      return;
    }
    setProviderError(null);
    setSwitching(true);
    setSwitchLabel(`Mencari di ${label}...`);
    try {
      const searchItems = (prov, res) => {
        if (prov === 'stream') {
          if (Array.isArray(res)) return res;
          return Array.isArray(res?.data) ? res.data : [];
        }
        // Donghua search returns { data: [...] } (bare array, no animeList).
        const d = res?.data ?? res;
        if (Array.isArray(d)) return d;
        return d?.animeList || [];
      };
      const itemId = (it) => it?.slug || it?.animeId || null;
      let items = searchItems(target, await animeAPI.search(query, target));
      if (items.length === 0) {
        // Retry with progressively shorter keywords ("sakamoto days part 2"
        // → "sakamoto days part" → "sakamoto days") until something hits.
        const toks = titleTokens(query);
        for (let n = toks.length - 1; n >= 2 && items.length === 0; n--) {
          const short = toks.slice(0, n).join(' ');
          items = searchItems(target, await animeAPI.search(short, target));
        }
      }
      const ranked = items
        .map((it) => ({ it, score: titleMatchScore(query, it?.title || '') }))
        .filter((r) => itemId(r.it) && r.score >= 0.4)
        .sort((a, b) => b.score - a.score);
      if (ranked.length === 0) throw new Error(`Tidak ditemukan di ${label}.`);
      const detailByProvider =
        target === 'samehadaku' ? animeAPI.getAnimeDetailSamehadaku
        : target === 'stream' ? animeAPI.getAnimeDetailStream
        : target === 'donghua' ? animeAPI.getDonghuaDetail
        : animeAPI.getAnimeDetail;
      const detailRes = await detailByProvider(itemId(ranked[0].it));
      const d = detailRes?.data || {};
      // Donghua detail nests episodes under episodes_list (newest-first)
      // with the title under `episode`; Stream uses `episodes` + eps_slug.
      const epList = target === 'stream' ? d.episodes || [] : target === 'donghua' ? d.episodes_list || d.episodes || [] : d.episodeList || d.episodes || [];
      const numOf = (ep) => {
        if (typeof ep?.eps === 'number') return ep.eps;
        const n = parseInt(ep?.eps ?? ep?.episodeNumber ?? ep?.number ?? '', 10);
        if (!Number.isNaN(n)) return n;
        const t = ep?.title ?? ep?.eps_title ?? ep?.episode ?? '';
        if (typeof t === 'number') return t;
        const s = String(t);
        // Strict episode-pattern first ("Episode 12"); trailing number next
        // ("Ep.12 (End)"). Loose first-digits is banned: anime names like
        // "Season 1", "Lv999", "Kaiju No. 8" would match the wrong number and
        // find() would land on the newest episode instead.
        const strict = s.match(/e?p(?:isode)?s?\.?\s*(\d+)/i);
        if (strict) return parseInt(strict[1], 10);
        const trail = s.match(/(\d+)\D*$/);
        if (trail) return parseInt(trail[1], 10);
        return null;
      };
      const match = epList.find((ep) => numOf(ep) === epNum);
      const newSlug = match?.episodeId || match?.eps_slug || match?.slug || null;
      if (!newSlug) throw new Error(`Episode ${epNum} tidak ada di ${label}.`);
      // Verify before navigating: fetch the mapped episode and confirm its
      // own number matches. Guards against slug/number mismatches in API data.
      const fetchEpisodeByProvider =
        target === 'samehadaku' ? animeAPI.getEpisodeDetailSamehadaku
        : target === 'stream' ? animeAPI.getEpisodeDetailStream
        : target === 'donghua' ? animeAPI.getDonghuaEpisode
        : animeAPI.getEpisodeDetail;
      let epCheck = null;
      try {
        epCheck = await fetchEpisodeByProvider(newSlug);
      } catch {
        epCheck = null;
      }
      const checkPayload = target === 'donghua' ? epCheck || {} : epCheck?.data || epCheck || {};
      const hasPlayable = !!(
        checkPayload.defaultStreamingUrl || checkPayload.url ||
        checkPayload.server || checkPayload.servers ||
        checkPayload.stream_links?.length || checkPayload.download_links?.length ||
        checkPayload.streaming?.servers?.length
      );
      if (!epCheck || !hasPlayable) {
        throw new Error(`Episode ${epNum} tidak bisa dibuka di ${label}.`);
      }
      const checkTitle = checkPayload.title || epCheck?.episode || '';
      const checkNum = parseEpisodeNumber(checkTitle);
      if (checkNum != null && checkNum !== epNum) {
        throw new Error(`Episode tidak cocok di ${label} (dapat episode ${checkNum}).`);
      }
      navigate(`/watch/${newSlug}?provider=${target}`, { state: { provider: target } });
    } catch (e) {
      setProviderError(e?.message || `Gagal pindah ke ${label}.`);
      setSwitching(false);
    }
  };

  const toEmbedUrl = (url) => {
    if (!url) return url;
    if (url.includes('youtube.com') || url.includes('youtu.be')) {
      const v = url.split('v=')[1]?.split('&')[0] || url.split('/').pop();
      return `https://www.youtube.com/embed/${v}`;
    }
    if (url.includes('drive.google.com')) {
      const f = url.split('/d/')[1]?.split('/')[0];
      return `https://drive.google.com/file/d/${f}/preview`;
    }
    return url;
  };

  const useVideoJs = videoUrl && isDirectVideoUrl(videoUrl) && !videoFailed;
  const useIframe = videoUrl && (!isDirectVideoUrl(videoUrl) || videoFailed);

  // Server identity helper lives above the early returns: the dead-source
  // effect below needs it and hooks must never sit after a return.
  const serverIdentity = (s) => s?.serverId || s?.href || s?.url || null;

  // Dead upstream source (proxy dead page postMessage): auto-advance to the
  // next server in the current quality without requiring a click. Deduped
  // per player instance because the dead page signals twice. If a switch is
  // still in flight, retry shortly instead of dropping the signal — the
  // dedupe mark is only set once the advance actually starts.
  // No-ops until episodeData exists.
  useEffect(() => {
    const qualities = episodeData?.server?.qualities;
    if (!qualities) return undefined;
    const key = `${videoUrl}::${playerNonce}`;
    const servers = qualities.find(q => q.title === selectedQuality)?.serverList || [];
    const identity = (s) => serverIdentity(s) || s?.title;
    const curKey = identity(selectedServer);
    let attempts = 0;
    let timer = null;
    const advance = () => {
      if (deadHandledRef.current === key) return;
      if (switching) {
        if (attempts < 8) {
          attempts++;
          timer = setTimeout(advance, 700);
        }
        return;
      }
      deadHandledRef.current = key;
      devWarn('[Watch] Dead upstream source, auto-advancing server.');
      if (servers.length < 2) {
        setProviderError('Sumber video ini mati. Coba kualitas lain.');
        return;
      }
      const idx = servers.findIndex((s) => identity(s) === curKey);
      const next = servers[idx + 1] || servers[(idx + 1) % servers.length];
      if (next && identity(next) !== curKey) handleServerSelect(next, selectedQuality);
      else setProviderError('Sumber video ini mati. Coba kualitas lain.');
    };
    const onMsg = (e) => {
      if (!e || e.data?.type !== 'funknime:dead-source') return;
      if (e.origin !== window.location.origin) return;
      attempts = 0;
      advance();
    };
    window.addEventListener('message', onMsg);
    return () => {
      window.removeEventListener('message', onMsg);
      if (timer) clearTimeout(timer);
    };
  });

  if (loading) return <div className="loading-container main-container"><div className="spinner" /><p>Memuat video...</p></div>;

  if (error || !episodeData) {
    const nf = error?.includes('tidak ditemukan') || error?.includes('404');
    return (
      <div className="error-container main-container">
        <div className="error-icon" aria-hidden="true">
          <Icon name={nf ? 'search' : 'alert'} size={28} />
        </div>
        <h2>{nf ? 'Episode tidak ditemukan' : 'Terjadi kesalahan'}</h2>
        <p className="error-hint">{error || 'Episode tidak ditemukan'}</p>
        <div className="error-actions">
          <button type="button" className="btn btn-secondary" onClick={() => navigate(-1)}>
            <Icon name="arrow-left" size={16} /> Kembali
          </button>
          <Link to="/" className="btn btn-secondary">Ke Beranda</Link>
        </div>
      </div>
    );
  }

  const iframeSrc = useIframe ? toEmbedUrl(videoUrl) : null;
  const backId = animeData?.slug ?? animeData?.animeId ?? animeData?.id ?? episodeData?.animeId ?? episodeData?.animeSlug;
  const hasBack = backId != null && String(backId).trim() !== '';
  const currentServers = episodeData?.server?.qualities?.find(q => q.title === selectedQuality)?.serverList || [];
  // Hide qualities with no servers (e.g. 360p with an empty list) so users
  // never land on a quality tab that has nothing clickable.
  const visibleQualities = (episodeData?.server?.qualities || []).filter(q => q.serverList?.length > 0);

  // Same-episode navigation keeps the provider in the URL so the next
  // episode replays from the same provider endpoint after refresh.
  const watchNavTo = (slug) => activeProvider
    ? { pathname: `/watch/${slug}`, search: `?provider=${activeProvider}` }
    : `/watch/${slug}`;

  // Slow-embed escape hatch: the user picks the next server in the current
  // quality (explicit pick, never silent auto-play).
  const handleTryNextServer = () => {
    if (currentServers.length < 2) return;
    const key = (s) => serverIdentity(s) || s?.title;
    const idx = currentServers.findIndex((s) => key(s) === key(selectedServer));
    const next = currentServers[(idx + 1) % currentServers.length];
    handleServerSelect(next);
  };

  return (
    <div className="watch-page main-container">
      <div style={{ marginBottom: 'var(--space-3)' }}>
        {hasBack ? (
          <Link to={activeProvider && activeProvider !== 'donghua' ? `/anime/${activeProvider}/${backId}` : `/anime/${backId}`} className="back-link">
            <Icon name="arrow-left" size={16} /> {(animeData?.title || 'Anime').substring(0, 40)}
          </Link>
        ) : (
          <button type="button" className="back-link" onClick={() => navigate(-1)}>
            <Icon name="arrow-left" size={16} /> Kembali
          </button>
        )}
      </div>

      <h1 style={{ fontSize: 'var(--text-xl)', fontWeight: 700, marginBottom: 'var(--space-4)' }}>{episodeData.title}</h1>

      <div className="video-player-wrapper">
        {switching && <WatchLoading message="Mengganti server..." serverName={switchLabel} />}
        {videoUrl ? (
          useVideoJs ? (
            <Player.Provider key={videoUrl}>
              <VideoSkin>
                <Video
                  ref={(el) => {
                    videoElRef.current = el;
                    if (el) {
                      el.onerror = () => {
                        devLog('[Watch] Video.js failed, falling back to iframe');
                        setVideoFailed(true);
                        setSwitching(false);
                      };
                    }
                  }}
                  src={videoUrl}
                  playsInline
                  autoPlay
                />
              </VideoSkin>
            </Player.Provider>
          ) : iframeSrc ? (
            <EmbedPlayer
              key={`${iframeSrc}::${playerNonce}`}
              src={iframeSrc}
              title={episodeData.title}
              onLoad={() => setSwitching(false)}
              onTryNext={currentServers.length > 1 ? handleTryNextServer : undefined}
            />
          ) : (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%' }}>
              <a href={videoUrl} target="_blank" rel="noopener noreferrer" className="btn btn-primary">Buka Video <Icon name="external-link" size={14} /></a>
            </div>
          )
        ) : needsPick ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2)', alignItems: 'center', justifyContent: 'center', height: '100%', padding: 'var(--space-4)', textAlign: 'center' }}>
            <p style={{ color: 'var(--text-secondary)', margin: 0 }}>Server utama tidak bisa diputar di sini. Pilih salah satu server di bawah untuk mulai menonton.</p>
          </div>
        ) : (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%' }}><div className="spinner" aria-label="Memuat" /></div>
        )}
      </div>

      <div className="server-selector">
        {episodeData && !episodeData.donghua_details && (
          <div className="provider-tabs" role="group" aria-label="Pilih sumber provider">
            {/* Anime episodes offer anime sources only; donghua is a
                separate catalog and never a source for anime episodes. */}
            {ANIME_PROVIDERS.filter((p) => p.id !== 'donghua').map((p) => (
              <button
                key={p.id}
                type="button"
                className={`quality-tab ${activeProvider === p.id ? 'active' : ''}`}
                aria-pressed={activeProvider === p.id}
                disabled={switching}
                onClick={() => handleProviderSwitch(p.id)}
              >
                {p.label}
              </button>
            ))}
          </div>
        )}
        {providerError && <p className="error-hint" role="alert">{providerError}</p>}
        {visibleQualities.length > 0 && (
          <div className="quality-tabs">
            {visibleQualities.map(q => (
              <button key={q.title} type="button" className={`quality-tab ${selectedQuality === q.title ? 'active' : ''}`} onClick={() => handleQualityChange(q.title)}>{q.title}</button>
            ))}
          </div>
        )}
        <div className="server-list">
          {currentServers.map((s, idx) => (
            <button key={serverIdentity(s) || idx} type="button" className={`server-btn ${selectedServer && serverIdentity(selectedServer) === serverIdentity(s) ? 'active' : ''}`} onClick={() => handleServerSelect(s)}>{s.title}</button>
          ))}
        </div>
        <p className="error-hint" style={{ marginTop: 'var(--space-2)' }}>Jika video tidak muncul, coba server atau kualitas lain.</p>
      </div>

      <div className="episode-navigation">
        {(episodeData?.navigation?.previous_episode || (episodeData?.hasPrevEpisode && !episodeData?.navigation)) && (
          <Link to={watchNavTo(episodeData?.navigation?.previous_episode?.slug || episodeData?.prevEpisode?.episodeId || episodeId)} className="btn btn-secondary" style={{ flex: 1, textAlign: 'center' }}>
            <Icon name="arrow-left" size={16} /> Eps Sebelumnya
          </Link>
        )}
        {(episodeData?.navigation?.next_episode || (episodeData?.hasNextEpisode && !episodeData?.navigation)) && (
          <Link to={watchNavTo(episodeData?.navigation?.next_episode?.slug || episodeData?.nextEpisode?.episodeId || episodeId)} className="btn btn-primary" style={{ flex: 1, textAlign: 'center' }}>
            Eps Berikutnya <Icon name="arrow-right" size={16} />
          </Link>
        )}
      </div>

      {animeData && (
        <div className="detail-header" style={{ marginTop: 'var(--space-5)' }}>
          <div className="detail-poster" style={{ width: '140px' }}>
            <img src={animeData.poster || animeData.poster_url} alt={animeData.title} loading="lazy" decoding="async" />
          </div>
          <div className="detail-info">
            <h2 style={{ fontSize: 'var(--text-lg)', marginBottom: 'var(--space-2)' }}>{animeData.title}</h2>
            <div className="detail-meta">
              {animeData.type && <span className="detail-meta-item"><Icon name="monitor" size={14} /> {animeData.type}</span>}
              {animeData.episodes != null && <span className="detail-meta-item"><Icon name="play" size={14} /> {animeData.episodes} Episode</span>}
              {animeData.status && <span className="detail-meta-item"><Icon name="check" size={14} /> {animeData.status}</span>}
              {animeData.duration && <span className="detail-meta-item"><Icon name="clock" size={14} /> {animeData.duration}</span>}
            </div>
            {animeData.genreList?.length > 0 && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--space-1)', marginTop: 'var(--space-2)' }}>
                {animeData.genreList.map(g => <span key={g.title} className="detail-meta-item" style={{ fontSize: '0.65rem' }}>{g.title}</span>)}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default Watch;
