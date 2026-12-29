import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { usePageMeta } from '../hooks/usePageMeta';
import { useUserData } from '../hooks/useUserData';
import { animeAPI } from '../services/api';
import { ANIME_PROVIDERS, providerById, sourcesFor } from '../services/details';
import { findSameEpisode, loadEpisode } from '../services/episodes';
import { watchPath } from '../utils/continueList';
import { fallbackServers, isProxied, isProxiedServer, isVideoFile, playableUrl } from '../utils/embeds';
import { parseEpisodeNumber, stripEpisodeSuffix } from '../utils/episode';
import { animeEpisodeItems, donghuaEpisodeItems, withHistory } from '../utils/episodeItems';
import { isJunkHistoryEntry } from '../utils/historyFactory';
import { animeListId, markSeen, markStarted } from '../utils/myList';
import { createWatchMeter, recordOpen } from '../utils/stats';
import { readJSON, writeJSON } from '../utils/storage';
import { animePath } from '../utils/titles';
import { animeHistory, donghuaHistory } from '../utils/watchHistory';
import EmbedPlayer from './EmbedPlayer';
import EpisodeList from './EpisodeList';
import Icon from './Icon';
import ListButton from './ListButton';
import NativePlayer from './NativePlayer';
import NextEpisodeOverlay from './NextEpisodeOverlay';
import './Watch.css';

const THEATER_KEY = 'mrfunk_theater';
const OPENING_SECONDS = 85;
// Learning a server's URL costs one request of the provider's limit.
const MAX_SERVER_TRIES = 5;
const PROVIDERS = [...ANIME_PROVIDERS.map((p) => p.id), 'donghua'];

const SHORTCUTS = [
  ['Spasi', 'Putar atau jeda'],
  ['← →', 'Mundur atau maju 5 detik'],
  ['J L', 'Mundur atau maju 10 detik'],
  ['O', `Lewati opening (${OPENING_SECONDS} detik)`],
  ['N P', 'Episode berikutnya atau sebelumnya'],
  ['T', 'Mode teater'],
  ['F', 'Layar penuh'],
];

const kindOf = (episode) => (episode.provider === 'donghua' ? 'donghua' : 'anime');
const historyOf = (episode) => (episode.provider === 'donghua' ? donghuaHistory : animeHistory);
const listIdOf = ({ provider, animeId }) => (provider === 'donghua' ? animeId : animeListId(provider, animeId));

const historyEntry = (episode, detail) => ({
  episodeId: episode.id,
  animeId: episode.animeId,
  animeTitle: detail?.title || episode.animeTitle,
  episodeTitle: episode.title,
  poster: detail?.poster || episode.poster,
  provider: episode.provider,
  nextEpisodeId: episode.nextId ?? '',
});

/** Everything that happens once when an episode is opened. */
const registerOpen = (episode) => {
  const entry = historyEntry(episode);
  if (isJunkHistoryEntry(entry)) return;
  const history = historyOf(episode);
  const kind = kindOf(episode);
  if (!history.find(episode.id)) recordOpen(kind);
  history.addToHistory(entry);
  markStarted(kind, listIdOf(episode));
  markSeen(kind, listIdOf(episode), episode.number);
};

const initialPlayback = ({ id, qualities, defaultUrl, ...episode }) => {
  const url = defaultUrl ? playableUrl(defaultUrl, historyOf(episode).getProgress(id)) : null;
  // Otakudesu does not say which entry its default is; it is the 480p one.
  const quality = qualities.find((q) => q.servers.some((s) => s.url === defaultUrl))
    ?? qualities.find((q) => q.title === '480p')
    ?? qualities[0];
  const server = quality?.servers.find((s) => s.url === defaultUrl) ?? null;
  return { url, quality: quality?.title, server, nonce: 0, failed: false };
};

const isTyping = (target) => /^(INPUT|SELECT|TEXTAREA)$/.test(target.tagName);

const useLandscapeFullscreen = () => useEffect(() => {
  const onChange = () => {
    // Not every browser can lock; the video still plays in portrait.
    if (document.fullscreenElement) screen.orientation?.lock?.('landscape')?.catch(() => {});
    else screen.orientation?.unlock?.();
  };
  document.addEventListener('fullscreenchange', onChange);
  return () => document.removeEventListener('fullscreenchange', onChange);
}, []);

const Choice = ({ label, children }) => (
  <div className="sources__row" role="group" aria-label={label}>
    <span className="sources__label">{label}</span>
    <div className="sources__options">{children}</div>
  </div>
);

const Episode = ({ episode }) => {
  const navigate = useNavigate();
  const { id, provider, animeId, qualities, prevId, nextId } = episode;
  const kind = kindOf(episode);
  const history = historyOf(episode);

  const [playback, setPlayback] = useState(() => initialPlayback(episode));
  const [detail, setDetail] = useState(episode.detail ?? null);
  const [pending, setPending] = useState(null);
  const [notice, setNotice] = useState(null);
  const [ended, setEnded] = useState(false);
  const video = useRef(null);
  const [hasVideo, setHasVideo] = useState(false);
  const [readyFrame, setReadyFrame] = useState(null);
  const [theater, setTheater] = useState(() => readJSON(THEATER_KEY, false));
  const stage = useRef(null);
  const frame = useRef(null);
  // Bumped by every new request; answers to older ones are dropped.
  const requestSeq = useRef(0);
  const deadFrame = useRef(null);
  // Servers and URLs opened since the visitor last chose one.
  const tried = useRef(new Set([episode.defaultUrl]));
  const proxyRefused = useRef(false);
  useLandscapeFullscreen();

  useEffect(() => () => { requestSeq.current += 1; }, []);

  // Title, poster and episode list, unless the episode answer had them.
  useEffect(() => {
    if (provider === 'donghua' || episode.detail) return undefined;
    const ctrl = new AbortController();
    providerById(provider).fetchDetail(animeId, { signal: ctrl.signal }).then(
      (res) => {
        if (ctrl.signal.aborted || !res?.data?.title) return;
        setDetail(res.data);
        history.addToHistory(historyEntry(episode, res.data));
      },
      () => {}, // the episode plays without it
    );
    return () => ctrl.abort();
  }, [episode, provider, animeId, history]);

  const title = detail?.title || episode.animeTitle;
  const poster = detail?.poster || episode.poster;
  const heading = episode.number == null ? episode.title : `Episode ${episode.number}`;
  usePageMeta({ title: `Nonton ${episode.title}`, image: poster });

  // ── Playback ──
  const meter = useMemo(() => createWatchMeter(), []);
  const onProgress = useCallback((time, duration) => {
    meter(time);
    if (time > 5) history.updateProgress(id, time, duration);
  }, [meter, history, id]);
  const getStart = useCallback(() => history.getProgress(id), [history, id]);
  const onVideo = useCallback((element) => {
    video.current = element;
    setHasVideo(element !== null);
  }, []);
  const onEnded = useCallback(() => setEnded(true), []);
  const onFail = useCallback(() => setPlayback((p) => ({ ...p, failed: true })), []);

  const frameKey = `${playback.url}::${playback.nonce}`;
  const native = playback.url && isVideoFile(playback.url) && !playback.failed;
  const controllable = hasVideo || readyFrame === frameKey;

  const control = (action, by) => {
    const v = video.current;
    if (v) {
      if (action === 'seek') v.currentTime = Math.max(0, Math.min(v.currentTime + by, v.duration || Infinity));
      else if (v.paused) v.play().catch(() => {});
      else v.pause();
    } else {
      // The proxied player has an opaque origin, which only '*' can address.
      frame.current?.contentWindow?.postMessage({ type: 'funknime:command', action, by }, '*');
    }
  };

  /** Play the first server that answers. Each is tried once, so dead ones never cycle. */
  const playFirst = async (candidates, chosen) => {
    requestSeq.current += 1;
    const seq = requestSeq.current;
    setEnded(false);
    setNotice(null);
    const open = candidates.filter(({ server }) => server === chosen
      || !(tried.current.has(server) || (proxyRefused.current && isProxiedServer(server))));
    for (const { server: candidate, quality } of open.slice(0, MAX_SERVER_TRIES)) {
      tried.current.add(candidate);
      setPending(`Memuat server ${candidate.title}`);
      setPlayback((p) => ({ ...p, quality, server: candidate }));
      let limited = null;
      const url = await animeAPI.resolveServerUrl(candidate.provider, candidate).catch((err) => {
        if (err.statusCode === 429) limited = err.message;
        return null;
      });
      if (seq !== requestSeq.current) return;
      if (limited) {
        setPending(null);
        setNotice(limited);
        return;
      }
      if (url && !tried.current.has(url)) {
        tried.current.add(url);
        setPlayback((p) => ({ ...p, url: playableUrl(url, getStart()), nonce: p.nonce + 1, failed: false }));
        setPending(null);
        return;
      }
    }
    setPending(null);
    setNotice('Server untuk episode ini tidak bisa diputar. Coba server atau sumber lain.');
  };

  const openServer = (server, quality) => {
    tried.current = new Set();
    playFirst([{ server, quality }, ...fallbackServers(qualities, quality, server)], server);
  };

  const switchProvider = async (target) => {
    requestSeq.current += 1;
    const seq = requestSeq.current;
    setNotice(null);
    setPending(`Mencari di ${providerById(target).label}`);
    try {
      const episodeId = await findSameEpisode(target, { title, number: episode.number });
      if (seq === requestSeq.current) navigate(watchPath(episodeId, target), { state: { title } });
    } catch (err) {
      if (seq !== requestSeq.current) return;
      setPending(null);
      setNotice(err.message);
    }
  };

  const servers = qualities.find((q) => q.title === playback.quality)?.servers ?? [];
  const serverIndex = servers.indexOf(playback.server);

  // ── Navigation and shortcuts ──
  const nextPath = nextId && watchPath(nextId, provider);
  const prevPath = prevId && watchPath(prevId, provider);
  const linkState = { title };
  const playNext = useCallback(() => navigate(nextPath, { state: { title } }), [navigate, nextPath, title]);

  const toggleTheater = () => {
    setTheater(!theater);
    writeJSON(THEATER_KEY, !theater);
  };
  const toggleFullscreen = () => {
    if (document.fullscreenElement) document.exitFullscreen();
    else stage.current.requestFullscreen?.();
  };

  /** True when the key did something. */
  const pressKey = (key, inPlayer) => {
    const run = {
      n: nextPath && playNext,
      p: prevPath && (() => navigate(prevPath, { state: linkState })),
      t: toggleTheater,
      o: controllable && (() => control('seek', OPENING_SECONDS)),
      // The player has its own bindings for these while it holds the focus.
      ...(inPlayer ? {} : {
        f: toggleFullscreen,
        ...(controllable && {
          ' ': () => control('toggle'),
          k: () => control('toggle'),
          j: () => control('seek', -10),
          l: () => control('seek', 10),
          arrowleft: () => control('seek', -5),
          arrowright: () => control('seek', 5),
        }),
      }),
    }[key.toLowerCase()];
    run?.();
    return Boolean(run);
  };
  useEffect(() => {
    const onKey = (e) => {
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || isTyping(e.target) || e.target.closest('dialog')) return;
      // Space on a focused control presses that control.
      if (e.key === ' ' && e.target.closest('button, a, summary')) return;
      if (pressKey(e.key, stage.current?.contains(e.target))) e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  // Messages from the proxied player (api/desustream-page.js).
  const onPlayerMessage = (msg) => {
    if (msg.type === 'funknime:ready') setReadyFrame(frameKey);
    else if (msg.type === 'funknime:progress') onProgress(Number(msg.time), Number(msg.duration));
    else if (msg.type === 'funknime:ended') setEnded(true);
    else if (msg.type === 'funknime:key') pressKey(String(msg.key), true);
    else if (msg.type === 'funknime:dead-source') {
      // The dead page signals twice; act once per player instance.
      if (deadFrame.current === frameKey) return;
      deadFrame.current = frameKey;
      if (msg.blocked) proxyRefused.current = true;
      playFirst(fallbackServers(qualities, playback.quality, playback.server));
    }
  };

  const readHistory = useCallback(() => history.getHistory(), [history]);
  const opened = useUserData(readHistory);
  const items = useMemo(
    () => (provider === 'donghua'
      ? donghuaEpisodeItems({ episodes_list: episode.donghuaEpisodes })
      : animeEpisodeItems(detail?.episodeList, provider)),
    [provider, episode, detail],
  );
  const titlePath = animePath(provider, animeId);

  return (
    <div className={`watch${theater ? ' watch--theater' : ''}`}>
      <div className="watch__stage" ref={stage}>
        {native ? (
          <NativePlayer
            key={frameKey}
            src={playback.url}
            getStart={getStart}
            onVideo={onVideo}
            onProgress={onProgress}
            onEnded={onEnded}
            onFail={onFail}
          />
        ) : playback.url ? (
          <EmbedPlayer
            key={frameKey}
            frameRef={frame}
            src={playback.url}
            title={episode.title}
            onMessage={isProxied(playback.url) ? onPlayerMessage : undefined}
            onTryNext={servers.length > 1 ? () => openServer(servers[(serverIndex + 1) % servers.length], playback.quality) : undefined}
          />
        ) : (
          <p className="watch__pick">Server utama tidak bisa diputar di sini. Pilih salah satu server di bawah.</p>
        )}
        {pending && (
          <div className="watch__pending" role="status"><div className="spinner" aria-hidden="true" /><p>{pending}</p></div>
        )}
        {ended && nextPath && <NextEpisodeOverlay onNext={playNext} onCancel={() => setEnded(false)} />}
      </div>

      <div className="watch__main">
        <div className="player-bar">
          <div className="player-bar__group">
            {prevPath && <Link to={prevPath} state={linkState} className="btn"><Icon name="arrow-left" size={18} /> Sebelumnya</Link>}
            {nextPath && <Link to={nextPath} state={linkState} className="btn btn-primary">Berikutnya <Icon name="arrow-right" size={18} /></Link>}
          </div>
          <div className="player-bar__group">
            {controllable && (
              <button type="button" className="btn" onClick={() => control('seek', OPENING_SECONDS)}>
                <Icon name="skip-forward" size={18} /> Lewati opening
              </button>
            )}
            <button type="button" className="btn player-bar__theater" onClick={toggleTheater} aria-pressed={theater}>
              <Icon name="theater" size={18} /> Teater
            </button>
          </div>
        </div>

        <div className="watch__title">
          <div>
            <h1><Link to={titlePath}>{title}</Link></h1>
            <p>{heading}</p>
          </div>
          <ListButton kind={kind} entry={{ id: listIdOf(episode), title, poster }} />
        </div>

        <section className="sources" aria-label="Pilihan server">
          <Choice label="Sumber">
            {sourcesFor(provider).map((p) => (
              <button key={p.id} type="button" className={`filter-tab${p.id === provider ? ' active' : ''}`} aria-pressed={p.id === provider}
                disabled={Boolean(pending)} onClick={() => { if (p.id !== provider) switchProvider(p.id); }}>
                {p.label}
              </button>
            ))}
          </Choice>
          {qualities.length > 1 && (
            <Choice label="Kualitas">
              {qualities.map((q) => (
                <button key={q.title} type="button" className={`filter-tab${q.title === playback.quality ? ' active' : ''}`}
                  aria-pressed={q.title === playback.quality} onClick={() => openServer(q.servers[0], q.title)}>
                  {q.title}
                </button>
              ))}
            </Choice>
          )}
          {servers.length > 0 && (
            <Choice label="Server">
              {servers.map((s, i) => (
                <button key={s.serverId ?? s.url ?? i} type="button" className={`filter-tab${s === playback.server ? ' active' : ''}`}
                  aria-pressed={s === playback.server} onClick={() => openServer(s, playback.quality)}>
                  {s.title}
                </button>
              ))}
            </Choice>
          )}
          <p className="sources__hint" role={notice ? 'alert' : undefined}>{notice ?? 'Video tidak muncul? Coba server lain.'}</p>
        </section>

        <details className="shortcuts">
          <summary><Icon name="keyboard" size={18} /> Pintasan keyboard</summary>
          <dl>
            {SHORTCUTS.map(([keys, text]) => (
              <div key={keys}><dt>{keys.split(' ').map((k) => <kbd key={k}>{k}</kbd>)}</dt><dd>{text}</dd></div>
            ))}
          </dl>
          <p>Putar, jeda, maju, dan lewati opening hanya berfungsi di server yang videonya bisa dikendalikan dari sini.</p>
        </details>
      </div>

      <aside className="watch__side">
        {items.length > 0 && <EpisodeList items={withHistory(items, opened)} currentId={id} linkState={linkState} />}
      </aside>
    </div>
  );
};

/** The same episode elsewhere, for when its own source fails. Runs on request only. */
const OtherSources = ({ failed, title, number }) => {
  const navigate = useNavigate();
  const [pending, setPending] = useState(null);
  const [notice, setNotice] = useState(null);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  const open = async ({ id: target, label }) => {
    setPending(`Mencari di ${label}`);
    setNotice(null);
    try {
      const id = await findSameEpisode(target, { title, number });
      if (mounted.current) navigate(watchPath(id, target), { replace: true, state: { title } });
    } catch (err) {
      if (!mounted.current) return;
      setPending(null);
      setNotice(err.message);
    }
  };

  return (
    <>
      <div className="error-actions">
        {sourcesFor(failed).filter((p) => p.id !== failed).map((p) => (
          <button key={p.id} type="button" className="btn" disabled={Boolean(pending)} onClick={() => open(p)}>Tonton di {p.label}</button>
        ))}
      </div>
      <p className="error-hint" role="status">{pending ?? notice}</p>
    </>
  );
};

const Watch = () => {
  const { episodeId } = useParams();
  const { state } = useLocation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const param = searchParams.get('provider')?.toLowerCase();
  const hint = PROVIDERS.includes(param) ? param : null;
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState(null);
  const loaded = useRef(null);

  useEffect(() => {
    // The provider that answered is written to the URL below, so that a refresh
    // asks it first. That must not load the episode again.
    if (loaded.current === `${episodeId}:${hint}`) return undefined;
    loaded.current = null;
    let mounted = true;
    loadEpisode(episodeId, hint).then(
      (episode) => {
        if (!mounted) return;
        loaded.current = `${episodeId}:${episode.provider}`;
        registerOpen(episode);
        setResult({ episodeId, attempt, episode });
        if (episode.provider !== hint) navigate(watchPath(episodeId, episode.provider), { replace: true });
      },
      (err) => { if (mounted) setResult({ episodeId, attempt, error: err }); },
    );
    return () => { mounted = false; };
  }, [episodeId, hint, attempt, navigate]);

  const current = result?.episodeId === episodeId && result.attempt === attempt ? result : null;
  if (!current) {
    return (
      <div className="watch" role="status">
        <div className="watch__stage"><div className="watch__pending"><div className="spinner" aria-hidden="true" /><p>Memuat episode...</p></div></div>
      </div>
    );
  }
  if (current.error) {
    const missing = current.error.statusCode === 404 || /tidak ditemukan/.test(current.error.message);
    // Donghua ids spell out the title; anime ids are often abbreviations.
    const title = state?.title ?? (hint === 'donghua'
      ? stripEpisodeSuffix(episodeId.replace(/-/g, ' '))
      : animeHistory.find(episodeId)?.animeTitle);
    const number = parseEpisodeNumber(episodeId);
    const movable = title && number != null && current.error.statusCode !== 429;
    return (
      <div className="error-container main-container" role="alert">
        <div className="error-icon" aria-hidden="true"><Icon name={missing ? 'search' : 'alert'} size={28} /></div>
        <h2>{missing ? 'Episode tidak ditemukan' : 'Episode gagal dimuat'}</h2>
        <p className="error-hint">{missing ? 'Alamatnya mungkin sudah berubah. Cari judulnya untuk membuka episode ini.' : current.error.message}</p>
        <div className="error-actions">
          {missing
            ? <Link to="/search" className="btn btn-primary"><Icon name="search" size={18} /> Cari judul</Link>
            : <button type="button" className="btn btn-primary" onClick={() => setAttempt((n) => n + 1)}>Coba lagi</button>}
          <button type="button" className="btn" onClick={() => navigate(-1)}>Kembali</button>
        </div>
        {movable && <OtherSources key={episodeId} failed={hint} title={title} number={number} />}
      </div>
    );
  }
  return <Episode key={`${current.episode.provider}:${episodeId}`} episode={current.episode} />;
};

export default Watch;
