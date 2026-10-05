import { useEffect, useState, useCallback } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { comicAPI, appendUniqueComics } from '../services/api';
import ErrorPage from './ErrorPage';
import Icon from './Icon';
import ComicTypeBadge from './ComicTypeBadge';
import './Komik.css';

const isDev = typeof import.meta !== 'undefined' && import.meta.env?.DEV;
const devWarn = (...args) => { if (isDev) console.warn('[Komik]', ...args); };

const proxyImage = (url) => {
  if (!url) return '';
  if (url.startsWith('/api/img-proxy') || url.startsWith('data:')) return url;
  if (isDev) return url;
  return `/api/img-proxy?url=${encodeURIComponent(url)}`;
};

const placeholderImg = (text) =>
  `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="200" height="280" viewBox="0 0 200 280">` +
    `<rect width="200" height="280" fill="#181822"/>` +
    `<text x="100" y="140" text-anchor="middle" fill="#7E7E9C" font-family="sans-serif" font-size="14" font-weight="bold">` +
    (text || 'Komik').substring(0, 16) +
    `</text></svg>`
  )}`;

const KomikCard = ({ comic }) => {
  const { slug, title, poster, chapter, type, country, rating } = comic;
  const posterUrl = poster
    ? proxyImage(poster)
    : placeholderImg(title);

  return (
    <Link to={`/komik/${slug}`} className="anime-card card komik-card" title={title}>
      <div className="card-image-wrapper">
        <ComicTypeBadge type={type} country={country} />
        <img
          src={posterUrl}
          alt={`${title} poster`}
          className="poster"
          loading="lazy"
          decoding="async"
          width={200}
          height={280}
          referrerPolicy="no-referrer"
          onError={(e) => {
            const fallback = placeholderImg(title);
            if (e.target.src !== fallback) e.target.src = fallback;
          }}
        />
        <div className="card-overlay">
          <span className="play-icon"><Icon name="book" size={20} /></span>
        </div>
      </div>
      <div className="anime-info">
        <h3>{title}</h3>
        <div className="meta">
          {chapter && <span className="episode-count num">{chapter}</span>}
          {rating && <span className="score num"><Icon name="star" size={12} /> {rating}</span>}
        </div>
      </div>
    </Link>
  );
};

const SkeletonGrid = () => (
  <div className="anime-grid" aria-hidden="true">
    {Array.from({ length: 12 }).map((_, i) => (
      <div key={i} className="skeleton skeleton-card" />
    ))}
  </div>
);

const SkeletonRail = () => (
  <div className="home-rail-scroll" aria-hidden="true">
    {Array.from({ length: 8 }).map((_, i) => (
      <div key={i} className="home-rail-card">
        <div className="skeleton skeleton-card" />
      </div>
    ))}
  </div>
);

const Komik = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const query = searchParams.get('q') ?? '';

  const [latest, setLatest] = useState([]);
  const [populer, setPopuler] = useState([]);
  const [searchResults, setSearchResults] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchLoading, setSearchLoading] = useState(false);
  const [error, setError] = useState(null);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [searchInput, setSearchInput] = useState(query);
  const [rekomendasi, setRekomendasi] = useState([]);
  const [topComics, setTopComics] = useState([]);

  useEffect(() => {
    let cancelled = false;
    const ctrl = new AbortController();

    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const [latestRes, populerRes, rekomRes, topRes] = await Promise.all([
          comicAPI.getComicTerbaru(1, { signal: ctrl.signal }),
          comicAPI.getComicPopuler({ signal: ctrl.signal }).catch((e) => {
            devWarn('Populer fetch failed:', e?.message);
            return { comics: [] };
          }),
          comicAPI.getComicRecommendations({ signal: ctrl.signal }).catch((e) => {
            devWarn('Rekom fetch failed:', e?.message);
            return { comics: [] };
          }),
          comicAPI.getComicTop({ signal: ctrl.signal }).catch((e) => {
            devWarn('Top fetch failed:', e?.message);
            return { comics: [] };
          }),
        ]);
        if (cancelled) return;
        setLatest(latestRes.comics);
        setPopuler(populerRes.comics);
        setRekomendasi(rekomRes.comics ?? []);
        setTopComics(topRes.comics ?? []);
        setHasMore(latestRes.hasMore);
        setPage(1);
      } catch (err) {
        if (!cancelled && err?.name !== 'AbortError') {
          devWarn('Load error:', err);
          setError(err?.message ?? 'Gagal memuat komik');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    return () => { cancelled = true; ctrl.abort(); };
  }, []);

  useEffect(() => {
    if (!query.trim()) {
      setSearchResults([]);
      setSearchLoading(false);
      return;
    }
    let cancelled = false;
    const ctrl = new AbortController();
    setSearchLoading(true);

    const timer = setTimeout(async () => {
      try {
        const res = await comicAPI.searchComics(query, { signal: ctrl.signal });
        if (!cancelled) setSearchResults(res.comics);
      } catch (err) {
        if (!cancelled && err?.name !== 'AbortError') {
          devWarn('Search error:', err);
          setSearchResults([]);
        }
      } finally {
        if (!cancelled) setSearchLoading(false);
      }
    }, 400);

    return () => { cancelled = true; clearTimeout(timer); ctrl.abort(); };
  }, [query]);

  const handleSearch = (e) => {
    e.preventDefault();
    const q = searchInput.trim();
    setSearchParams(q ? { q } : {});
  };

  const loadMore = useCallback(async () => {
    if (loadingMore || !hasMore) return;
    const nextPage = page + 1;
    setLoadingMore(true);
    try {
      const res = await comicAPI.getComicTerbaru(nextPage);
      setLatest((prev) => appendUniqueComics(prev, res.comics));
      setHasMore(res.hasMore);
      setPage(nextPage);
    } catch (err) {
      devWarn('Load more error:', err);
    } finally {
      setLoadingMore(false);
    }
  }, [page, hasMore, loadingMore]);

  if (error && !loading) {
    return (
      <div className="main-container">
        <ErrorPage
          title="Baca Komik"
          message={`Gagal memuat komik: ${error}`}
          hint="Coba lagi nanti."
          onRetry={() => window.location.reload()}
        />
      </div>
    );
  }

  const showSearch = query.trim().length > 0;

  return (
    <div className="komik-page main-container">
      <header className="page-header komik-hero">
          <div className="komik-hero-copy">
            <h1 className="main-title">Baca Komik</h1>
            <p className="subtitle">
              {showSearch
                ? `Hasil pencarian untuk "${query}"`
                : 'Baca manga, manhwa, dan manhua favoritmu'}
            </p>
          </div>

        <form className="komik-search-form" onSubmit={handleSearch} role="search">
          <input
            type="search"
            className="komik-search-input"
            placeholder="Cari judul komik..."
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            aria-label="Cari komik"
          />
          <button type="submit" className="btn btn-primary komik-search-btn" aria-label="Cari">
            <Icon name="search" size={16} /> Cari
          </button>
        </form>
      </header>

      {!showSearch && (
        <nav className="home-category-links komik-browse" aria-label="Jelajahi komik">
          <Link to="/komik/genres" className="home-category-link"><Icon name="layers" size={14} /> Genre</Link>
          <Link to="/komik/berwarna" className="home-category-link"><Icon name="sparkle" size={14} /> Berwarna</Link>
          <Link to="/komik/type/manga" className="home-category-link">Manga</Link>
          <Link to="/komik/type/manhwa" className="home-category-link">Manhwa</Link>
          <Link to="/komik/type/manhua" className="home-category-link">Manhua</Link>
        </nav>
      )}

      {loading ? (
        <div role="status" aria-live="polite">
          <div className="home-rail">
            <div className="section-header home-rail-header"><h3 className="home-rail-title">Populer</h3></div>
            <SkeletonRail />
          </div>
          <div className="home-rail">
            <div className="section-header home-rail-header"><h3 className="home-rail-title">Terbaru</h3></div>
            <SkeletonGrid />
          </div>
          <span className="visually-hidden">Memuat komik...</span>
        </div>
      ) : showSearch ? (
        <section className="komik-section">
          <div className="section-header komik-section-head">
            <h2 className="section-title">Hasil Pencarian</h2>
            <span className="komik-count num">
              {searchLoading ? '…' : `${searchResults.length} komik`}
            </span>
          </div>
          {searchLoading ? (
            <SkeletonGrid />
          ) : searchResults.length === 0 ? (
            <div className="empty-state">
              <p>Tidak ada komik yang cocok dengan <strong>&ldquo;{query}&rdquo;</strong>.</p>
            </div>
          ) : (
            <div className="anime-grid">
              {searchResults.map((comic, idx) => (
                <KomikCard key={comic.slug ?? idx} comic={comic} index={idx} />
              ))}
            </div>
          )}
        </section>
      ) : (
        <section className="home-category-section komik-shelves" aria-label="Rak komik">
          <div className="home-category-header">
            <h2 className="home-category-title">Jelajahi</h2>
            <div className="home-category-links">
              <Link to="/komik/genres" className="home-category-link">Genre</Link>
              <Link to="/komik/berwarna" className="home-category-link">Berwarna</Link>
            </div>
          </div>
          {populer.length > 0 && (
            <div className="home-rail">
              <div className="section-header home-rail-header">
                <h3 className="home-rail-title"><Icon name="flame" size={18} /> Populer</h3>
              </div>
              <div className="home-rail-scroll">
                {populer.slice(0, 15).map((comic, idx) => (
                  <div className="home-rail-card" key={comic.slug ?? idx}>
                    <KomikCard comic={comic} index={idx} />
                  </div>
                ))}
              </div>
            </div>
          )}

          {topComics.length > 0 && (
            <div className="home-rail">
              <div className="section-header home-rail-header">
                <h3 className="home-rail-title"><Icon name="star" size={18} /> Top Peringkat</h3>
              </div>
              <div className="home-rail-scroll">
                {topComics.slice(0, 12).map((comic, idx) => (
                  <div className="home-rail-card" key={comic.slug ?? idx}>
                    <KomikCard comic={comic} index={idx} />
                  </div>
                ))}
              </div>
            </div>
          )}

          {rekomendasi.length > 0 && (
            <div className="home-rail">
              <div className="section-header home-rail-header">
                <h3 className="home-rail-title"><Icon name="sparkle" size={18} /> Rekomendasi</h3>
              </div>
              <div className="home-rail-scroll">
                {rekomendasi.slice(0, 12).map((comic, idx) => (
                  <div className="home-rail-card" key={comic.slug ?? idx}>
                    <KomikCard comic={comic} index={idx} />
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="home-rail komik-latest">
            <div className="section-header home-rail-header">
              <h3 className="home-rail-title">Terbaru</h3>
              <span className="komik-count num">{latest.length} komik</span>
            </div>
            <div className="anime-grid">
              {latest.map((comic, idx) => (
                <KomikCard key={comic.slug ?? idx} comic={comic} index={idx} />
              ))}
            </div>
          </div>

          {hasMore && (
            <div className="komik-load-more">
              <button
                type="button"
                className="btn btn-secondary btn--lg"
                onClick={loadMore}
                disabled={loadingMore}
              >
                {loadingMore ? (
                  <>
                    <span className="spinner" style={{ width: 18, height: 18, borderWidth: 2 }} aria-hidden="true" />
                    Memuat...
                  </>
                ) : 'Muat Lebih Banyak'}
              </button>
            </div>
          )}
        </section>
      )}
    </div>
  );
};

export default Komik;
