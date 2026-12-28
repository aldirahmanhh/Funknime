import { useEffect, useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { animeAPI } from '../services/api';
import { getDonghuaHistory, formatTime } from '../utils/donghuaHistory';
import { isBookmarked, toggleBookmark } from '../utils/bookmarks';
import { isJunkTitle } from '../utils/historyFactory';
import { usePageMeta } from '../hooks/usePageMeta';
import { showPlaceholder } from '../utils/imageOptim';
import Icon from './Icon';
import './DonghuaDetail.css';

const DonghuaDetail = () => {
  const { slug } = useParams();
  const navigate = useNavigate();
  const [donghua, setDonghua] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [epSearch, setEpSearch] = useState('');
  const [saved, setSaved] = useState(false);
  usePageMeta({
    title: donghua?.title && `Nonton Donghua ${donghua.title}`,
    description: donghua?.synopsis,
    image: donghua?.poster,
  });
  useEffect(() => { setSaved(slug ? isBookmarked('donghua', slug) : false); }, [slug]);

  useEffect(() => {
    if (!slug) return;
    let cancelled = false;
    const ctrl = new AbortController();

    const fetchDetail = async () => {
      try {
        setLoading(true);
        setError(null);
        setDonghua(null);
        setEpSearch('');
        const res = await animeAPI.getDonghuaDetail(slug, { signal: ctrl.signal });
        if (!cancelled) setDonghua(res?.data ?? res);
      } catch (err) {
        if (!cancelled && err?.name !== 'AbortError') {
          setError(err?.message ?? 'Gagal memuat detail donghua');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    fetchDetail();
    return () => { cancelled = true; ctrl.abort(); };
  }, [slug]);

  if (loading) {
    return (
      <div className="dd-loading main-container" role="status" aria-live="polite">
        <div className="dd-loading__inner">
          <div className="dd-loading__poster" aria-hidden="true" />
          <div className="dd-loading__lines" aria-hidden="true">
            <div className="dd-loading__line dd-loading__line--title" />
            <div className="dd-loading__line dd-loading__line--sub" />
            <div className="dd-loading__line dd-loading__line--meta" />
          </div>
        </div>
        <span className="visually-hidden">Memuat detail donghua…</span>
      </div>
    );
  }

  if (error || !donghua) {
    return (
      <div className="error-container main-container">
        <div className="error-icon" aria-hidden="true"><Icon name="search" size={28} /></div>
        <h2>Donghua Tidak Ditemukan</h2>
        <p className="error-message">{error ?? 'Donghua tidak ditemukan'}</p>
        <p className="error-hint">URL mungkin salah atau konten belum tersedia.</p>
        <div className="error-actions">
          <button type="button" className="btn btn-primary" onClick={() => navigate(-1)}>
            Kembali
          </button>
          <Link to="/donghua-ongoing" className="btn btn-secondary">Donghua Ongoing</Link>
        </div>
      </div>
    );
  }

  const title       = donghua.title ?? 'Unknown Title';
  const poster      = donghua.poster ?? donghua.poster_url ?? '';
  const synopsis    = donghua.synopsis ?? donghua.description ?? 'Sinopsis tidak tersedia.';
  const status      = donghua.status ?? null;
  const type        = donghua.type ?? 'Donghua';
  const rating      = donghua.rating ?? null;
  const studio      = donghua.studio ?? null;
  const released    = donghua.released ?? donghua.released_on ?? null;
  const duration    = donghua.duration ?? null;
  const epCount     = donghua.episodes_count ?? null;
  const genres      = donghua.genres ?? donghua.genreList ?? [];
  const episodes    = (donghua.episodes_list ?? donghua.episodes ?? donghua.episodeList ?? [])
    // Drop scraped non-episode posts (shortlink tutorials, [ADS] stubs) so
    // users can't open them, and they never reach watch history.
    .filter((ep) => !isJunkTitle(ep.episode ?? ep.title ?? ''));

  const firstEp  = episodes.length > 0 ? episodes[episodes.length - 1] : null;
  const latestEp = episodes.length > 0 ? episodes[0] : null;
  const firstSlug  = firstEp?.slug  ?? firstEp?.episodeId  ?? '';
  const latestSlug = latestEp?.slug ?? latestEp?.episodeId ?? '';

  const filteredEps = epSearch.trim()
    ? episodes.filter(ep => {
        const t = ep.episode ?? ep.title ?? '';
        return t.toLowerCase().includes(epSearch.toLowerCase());
      })
    : episodes;

  const isOngoing = status?.toLowerCase().includes('ongoing');

  const lastWatch = (() => {
    try {
      const h = getDonghuaHistory();
      return h.find((x) => x.animeId === slug) || null;
    } catch { return null; }
  })();

  const handleBookmark = () => {
    setSaved(toggleBookmark('donghua', {
      id: slug,
      title,
      poster,
      url: `/donghua/${slug}`,
    }));
  };

  return (
    <article className="dd main-container" aria-labelledby="dd-title">

      <nav className="breadcrumb" aria-label="Breadcrumb">
        <Link to="/">Beranda</Link>
        <span className="breadcrumb-sep" aria-hidden="true">/</span>
        <Link to="/donghua-ongoing">Donghua</Link>
        <span className="breadcrumb-sep" aria-hidden="true">/</span>
        <span className="breadcrumb-current" aria-current="page">{title}</span>
      </nav>

      <div className="dd-hero-wrap">
        {poster && (
          <div
            className="dd-hero-bg"
            style={{ backgroundImage: `url("${encodeURI(poster)}")` }}
            aria-hidden="true"
          />
        )}

        <div className="detail-header">
          <div className="detail-poster">
            <img
              src={poster}
              alt={`Poster ${title}`}
              referrerPolicy="no-referrer"
              loading="eager"
              onError={showPlaceholder(title)}
            />
            {status && (
              <span
                className={`dd-status-badge${isOngoing ? ' dd-status-badge--ongoing' : ''}`}
                aria-label={`Status: ${status}`}
              >
                {status}
              </span>
            )}
          </div>

          <div className="detail-info">
            <p className="text-eyebrow">{type}</p>
            <h1 id="dd-title">{title}</h1>

            <div className="detail-meta">
              {rating && (
                <span className="detail-meta-item">
                  <Icon name="star" size={14} /> <span className="num" style={{ color: 'var(--color-accent)' }}>{rating}</span>
                </span>
              )}
              {epCount && (
                <span className="detail-meta-item">
                  <Icon name="monitor" size={14} /> {epCount} eps
                </span>
              )}
              {released && (
                <span className="detail-meta-item">
                  <Icon name="calendar" size={14} /> {released}
                </span>
              )}
              {duration && (
                <span className="detail-meta-item">
                  <Icon name="clock" size={14} /> {duration}
                </span>
              )}
              {studio && (
                <span className="detail-meta-item">
                  {studio}
                </span>
              )}
            </div>

            {Array.isArray(genres) && genres.length > 0 && (
              <div className="dd-genres" role="list" aria-label="Genre">
                {genres.map((g, i) => {
                  const name = typeof g === 'string' ? g : g.name ?? g.title ?? '';
                  return (
                    <span key={i} className="dd-genre-chip" role="listitem">{name}</span>
                  );
                })}
              </div>
            )}

            {episodes.length > 0 && (
              <div className="dd-cta" role="group" aria-label="Mulai menonton">
                <Link to={`/watch/${firstSlug}?provider=donghua`} className="btn btn-primary">
                  <Icon name="play" size={16} /> Episode 1
                </Link>
                {episodes.length > 1 && (
                  <Link to={`/watch/${latestSlug}?provider=donghua`} className="btn btn-secondary">
                    Episode Terbaru
                  </Link>
                )}
                {lastWatch?.episodeId && lastWatch.episodeId !== firstSlug && lastWatch.episodeId !== latestSlug && (
                  <Link to={`/watch/${lastWatch.episodeId}?provider=donghua`} className="btn btn-secondary" style={{ borderColor: 'var(--accent)' }}>
                    <Icon name="clock" size={16} /> Lanjut {lastWatch.episodeTitle || lastWatch.episodeId}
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
            )}
            {lastWatch?.episodeId && lastWatch.currentTime > 5 && (
              <div className="dd-continue" style={{ marginTop: 'var(--space-3)', display: 'flex', gap: 'var(--space-2)', alignItems: 'center', flexWrap: 'wrap' }}>
                <span className="chip chip--accent" style={{ fontSize: '0.75rem' }}><Icon name="clock" size={12} /> Terakhir ditonton</span>
                <span style={{ fontSize: '0.875rem', color: 'var(--text-secondary)' }}>
                  {lastWatch.episodeTitle || lastWatch.episodeId} · {formatTime(lastWatch.currentTime)}{lastWatch.duration ? ` / ${formatTime(lastWatch.duration)}` : ''}
                </span>
              </div>
            )}
          </div>
        </div>
      </div>

      <section className="dd-synopsis" aria-labelledby="dd-synopsis-heading">
        <h2 id="dd-synopsis-heading">Sinopsis</h2>
        <p>{synopsis}</p>
      </section>

      {episodes.length > 0 && (
        <section className="episode-list" aria-labelledby="dd-ep-heading">
          <div className="episode-list-header">
            <h2 id="dd-ep-heading" style={{ display: 'inline', fontSize: 'inherit', fontWeight: 'inherit' }}>
              Episode
              <span className="num" style={{ marginLeft: '6px', color: 'var(--text-muted)' }}>
                {episodes.length}
              </span>
            </h2>
            {episodes.length > 12 && (
              <div className="dd-episodes-search">
                <label htmlFor="ep-search" className="visually-hidden">Cari episode</label>
                <input
                  id="ep-search"
                  type="search"
                  placeholder="Cari episode…"
                  value={epSearch}
                  onChange={e => setEpSearch(e.target.value)}
                  aria-label="Cari episode"
                />
              </div>
            )}
          </div>

          {filteredEps.length === 0 ? (
            <p className="dd-episodes-empty">Tidak ada episode yang cocok.</p>
          ) : (
            <div className="dd-episode-scroll">
              {filteredEps.map((ep, idx) => {
                const epTitle = ep.episode ?? ep.title ?? `Episode ${idx + 1}`;
                const epSlug  = ep.slug ?? ep.episodeId ?? '';
                return (
                  <Link
                    key={epSlug || idx}
                    to={`/watch/${epSlug}?provider=donghua`}
                    className="episode-item"
                    aria-label={`Tonton ${epTitle}`}
                  >
                    <span className="episode-title">{epTitle}</span>
                    {ep.date && <span className="episode-date">{ep.date}</span>}
                  </Link>
                );
              })}
            </div>
          )}
        </section>
      )}

      {episodes.length === 0 && (
        <div className="empty-state">
          <p>Episode list tidak tersedia</p>
          <p className="error-hint">Detail lengkap mungkin belum tersedia dari API</p>
        </div>
      )}
    </article>
  );
};

export default DonghuaDetail;
