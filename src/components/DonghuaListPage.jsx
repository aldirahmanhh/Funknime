import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import AnimeCard from './AnimeCard';
import ErrorPage from './ErrorPage';
import Pagination from './Pagination';
import { SkeletonAnimeGrid } from './Skeleton';

/**
 * One page of donghua at a time. `fetchPage(page, { signal })` must be stable
 * and resolve to { items, hasMore }; a new identity restarts at page 1.
 */
const DonghuaListPage = ({ title, subtitle, status, fetchPage, emptyText, children }) => {
  const [request, setRequest] = useState({ fetchPage, page: 1, attempt: 0 });
  const [result, setResult] = useState(null);
  const active = request.fetchPage === fetchPage ? request : { fetchPage, page: 1, attempt: 0 };
  const { page, attempt } = active;

  useEffect(() => {
    const ctrl = new AbortController();
    fetchPage(page, { signal: ctrl.signal }).then(
      (data) => setResult({ fetchPage, page, attempt, ...data }),
      (err) => { if (err?.name !== 'AbortError') setResult({ fetchPage, page, attempt, error: err?.message ?? String(err) }); },
    );
    return () => ctrl.abort();
  }, [fetchPage, page, attempt]);

  const current = result?.fetchPage === fetchPage && result.page === page && result.attempt === attempt ? result : null;
  const loading = !current;
  const items = current?.items ?? [];

  const goTo = (next) => {
    setRequest({ fetchPage, page: next, attempt: 0 });
    window.scrollTo(0, 0);
  };

  return (
    <div className="main-container">
      <header className="page-header">
        <h1 className="main-title">{title}</h1>
        <p className="subtitle">{subtitle}</p>
      </header>
      {children}

      {loading ? <SkeletonAnimeGrid count={12} /> : current.error ? (
        <ErrorPage
          title="Gagal memuat donghua"
          message={current.error}
          onRetry={() => setRequest({ fetchPage, page, attempt: attempt + 1 })}
        />
      ) : items.length === 0 ? (
        <div className="empty-state">
          <p>{emptyText}</p>
          <Link to="/donghua-ongoing" className="btn btn-secondary">Lihat donghua terbaru</Link>
        </div>
      ) : (
        <div className="anime-grid">
          {items.map((item, idx) => (
            <AnimeCard
              key={item.slug || idx}
              anime={{ ...item, animeId: item.slug, episodes: item.current_episode ?? item.episodes, provider: 'donghua' }}
              index={idx}
              statusOverride={status}
              providerHint="Donghua"
            />
          ))}
        </div>
      )}

      {(page > 1 || current?.hasMore) && (
        <Pagination page={page} hasMore={Boolean(current?.hasMore)} loading={loading} onChange={goTo} />
      )}
    </div>
  );
};

export default DonghuaListPage;
