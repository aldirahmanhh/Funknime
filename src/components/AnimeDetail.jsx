import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { animeAPI, APIError } from '../services/api';
import { usePageMeta } from '../hooks/usePageMeta';
import { episodeNumberOf } from '../utils/episode';
import { isBookmarked, toggleBookmark } from '../utils/bookmarks';
import { showPlaceholder } from '../utils/imageOptim';
import Icon from './Icon';
import './AnimeDetail.css';

const PROVIDER_LABEL = { otakudesu: 'Otakudesu', samehadaku: 'Samehadaku', stream: 'Stream' };
const DETAIL_FETCHER = {
  otakudesu: animeAPI.getAnimeDetail,
  samehadaku: animeAPI.getAnimeDetailSamehadaku,
  stream: animeAPI.getAnimeDetailStream,
};

// Batch payload: downloadUrl.formats[].qualities[].urls[]
const batchQualities = (data) => (data?.downloadUrl?.formats ?? [])
  .flatMap((format) => format.qualities ?? [])
  .map((q) => ({ title: q.title, size: q.size, urls: (q.urls ?? []).filter((u) => /^https?:\/\//.test(u.url)) }))
  .filter((q) => q.urls.length > 0);

const PROVIDER_ORDER = ['otakudesu', 'samehadaku', 'stream'];

const AnimeDetail = () => {
  const { animeId, provider: providerParam } = useParams();
  const [anime, setAnime] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [batch, setBatch] = useState([]);
  const [providerUsed, setProviderUsed] = useState(null);
  const [saved, setSaved] = useState(false);

  usePageMeta({
    title: anime?.title && `Nonton ${anime.title}`,
    description: anime?.synopsis?.paragraphs?.[0],
    image: anime?.poster,
  });

  useEffect(() => {
    const ctrl = new AbortController();
    const { signal } = ctrl;
    const load = async () => {
      setLoading(true);
      setError(null);
      setAnime(null);
      setProviderUsed(null);
      setBatch([]);

      const start = Math.max(0, PROVIDER_ORDER.indexOf((providerParam || '').toLowerCase()));
      const order = [...PROVIDER_ORDER.slice(start), ...PROVIDER_ORDER.slice(0, start)];
      let failure = null;
      for (const provider of order) {
        try {
          const payload = (await DETAIL_FETCHER[provider](animeId, { signal }))?.data;
          if (signal.aborted) return;
          // Some providers answer unknown slugs with an empty shell.
          if (!payload?.title) continue;
          setAnime(payload);
          setProviderUsed(provider);
          setLoading(false);
          return;
        } catch (err) {
          if (signal.aborted) return;
          if (!(err instanceof APIError && err.statusCode === 404)) failure ??= err;
        }
      }
      setError(failure ? failure.message : null);
      setLoading(false);
    };
    load();
    return () => ctrl.abort();
  }, [animeId, providerParam]);

  // Sync bookmark state when slug/provider resolves
  useEffect(() => {
    setSaved(animeId ? isBookmarked('anime', `${providerUsed || providerParam || 'otakudesu'}:${animeId}`) : false);
  }, [animeId, providerParam, providerUsed]);

  const handleBookmark = () => {
    const provider = (providerUsed || providerParam || 'otakudesu').toLowerCase();
    const id = `${provider}:${animeId}`;
    setSaved(toggleBookmark('anime', {
      id,
      title: anime?.title ?? String(animeId),
      poster: anime?.poster ?? anime?.poster_url ?? '',
      url: provider === 'otakudesu' ? `/anime/${animeId}` : `/anime/${provider}/${animeId}`,
    }));
  };

  // Optional download links; only Otakudesu publishes batches here.
  useEffect(() => {
    const batchId = providerUsed === 'otakudesu' ? anime?.batch?.batchId : null;
    if (!batchId) return undefined;
    const ctrl = new AbortController();
    animeAPI.getBatch(batchId, { signal: ctrl.signal }).then(
      (res) => { if (!ctrl.signal.aborted) setBatch(batchQualities(res?.data)); },
      () => {},
    );
    return () => ctrl.abort();
  }, [anime, providerUsed]);

  if (loading) {
    return (
      <div className="loading-container main-container">
        <div className="spinner" aria-hidden />
        <p>Memuat detail anime...</p>
      </div>
    );
  }
  if (error) {
    return (
      <div className="error-container main-container">
        <p className="error-message">Gagal memuat detail anime: {error}</p>
        <button type="button" className="btn btn-primary" onClick={() => window.location.reload()}>Coba Lagi</button>
        <Link to="/" className="btn btn-secondary" style={{ marginTop: 8 }}>Kembali ke Beranda</Link>
      </div>
    );
  }
  if (!anime) {
    return (
      <div className="error-container main-container">
        <div className="error-icon"><Icon name="search" size={28} /></div>
        <h2>Anime tidak ditemukan</h2>
        <Link to="/" className="btn btn-primary">Kembali ke Beranda</Link>
      </div>
    );
  }

  const providerLabel = PROVIDER_LABEL[providerUsed];
  const episodeList = anime.episodeList ?? [];
  const totalEpisodes = anime.episodes ?? anime.episodeCount ?? episodeList.length;
  const watchTo = (epId) => ({ pathname: `/watch/${epId}`, search: `?provider=${providerUsed}` });
  const sortedEpisodeList = episodeList
    .map((ep) => ({ ...ep, number: episodeNumberOf(ep) }))
    .sort((a, b) => (a.number ?? Infinity) - (b.number ?? Infinity));
  const firstEpisode = sortedEpisodeList.length > 0 ? sortedEpisodeList[0] : null;

  return (
    <div className="anime-detail main-container" style={{ animation: 'fadeInUp 0.5s ease-out' }}>
      <nav className="breadcrumb" aria-label="Breadcrumb">
        <Link to="/">Beranda</Link>
        <span> / </span>
        <span>{anime.title}</span>
      </nav>

      <div className="detail-header">
        <div className="detail-poster">
          <img
            src={anime.poster ?? anime.poster_url ?? ''}
            alt={anime.title ?? 'Poster'}
            referrerPolicy="no-referrer"
            onError={showPlaceholder(anime.title)}
          />
        </div>
        <div className="detail-info">
          <h1>{anime.title}</h1>
          <div className="detail-meta">
            <span className="detail-meta-item">{providerLabel}</span>
            {anime.type && <span className="detail-meta-item">{anime.type}</span>}
            {totalEpisodes > 0 && <span className="detail-meta-item">{totalEpisodes} Episode</span>}
            {anime.status && <span className="detail-meta-item">{anime.status}</span>}
            {anime.duration && <span className="detail-meta-item">{anime.duration}</span>}
            {anime.studios && <span className="detail-meta-item">{anime.studios}</span>}
            {anime.aired && <span className="detail-meta-item">{anime.aired}</span>}
          </div>

          {anime.genreList?.length > 0 && (
            <div className="anime-genres">
              {anime.genreList.map((genre) => (genre.genreId ? (
                <Link key={genre.title} to={`/genres?genre=${genre.genreId}`} className="genre-link">{genre.title}</Link>
              ) : (
                <span key={genre.title} className="genre-link">{genre.title}</span>
              )))}
            </div>
          )}

          <div className="anime-actions">
            {firstEpisode?.episodeId && (
              <Link to={watchTo(firstEpisode.episodeId)} className="btn btn-primary">
                <Icon name="play" size={16} /> Putar Episode {firstEpisode.number ?? 1}
              </Link>
            )}
            <button
              type="button"
              className={`btn ${saved ? 'btn-primary' : 'btn-secondary'}`}
              onClick={handleBookmark}
              aria-pressed={saved}
            >
              <Icon name={saved ? 'bookmark-filled' : 'bookmark'} size={16} /> {saved ? 'Tersimpan' : 'Bookmark'}
            </button>
          </div>
        </div>
      </div>

      <div className="anime-synopsis">
        <h2>Sinopsis</h2>
        {anime.synopsis?.paragraphs?.length > 0 ? (
          anime.synopsis.paragraphs.map((para, idx) => (
            <p key={idx}>{para}</p>
          ))
        ) : (
          <p style={{ color: 'var(--text-muted)' }}>Sinopsis tidak tersedia.</p>
        )}
      </div>

      {batch.length > 0 && (
        <details className="batch-downloads">
          <summary><Icon name="download" size={16} /> Download batch</summary>
          <ul className="batch-downloads__list">
            {batch.map((q) => (
              <li key={q.title} className="batch-downloads__row">
                <span className="batch-downloads__quality">{q.title}{q.size && <small>{q.size}</small>}</span>
                <span className="batch-downloads__links">
                  {q.urls.map((u) => (
                    <a key={u.url} href={u.url} target="_blank" rel="noopener noreferrer">{u.title}</a>
                  ))}
                </span>
              </li>
            ))}
          </ul>
        </details>
      )}

      {sortedEpisodeList.length > 0 && (
        <div className="episode-list">
          <div className="episode-list-header">
            Daftar Episode ({sortedEpisodeList.length})
          </div>
          <div className="anime-episode-scroll">
            {sortedEpisodeList.map((episode, idx) => (
              <Link
                key={episode.episodeId ?? idx}
                to={watchTo(episode.episodeId)}
                className="episode-item"
              >
                <span className="episode-title">
                  {episode.number != null ? `Episode ${episode.number}` : episode.title ?? `Episode ${idx + 1}`}
                </span>
                {episode.date && <span className="episode-date">{episode.date}</span>}
              </Link>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default AnimeDetail;
