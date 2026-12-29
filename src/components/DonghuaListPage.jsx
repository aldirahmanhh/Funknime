import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import AnimeCard from './AnimeCard';
import ErrorPage from './ErrorPage';
import Pagination from './Pagination';
import SkeletonGrid from './Skeleton';

/**
 * One page of donghua at a time. `fetchPage(page, { signal })` must be stable
 * and resolve to { items, hasMore }; a new identity restarts at page 1.
 */
const DonghuaListPage = ({ title, fetchPage, emptyText, children }) => {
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
      <header className="page-header"><h1>{title}</h1></header>
      {children}

      {loading ? <SkeletonGrid /> : current.error ? (
        <ErrorPage
          title="Donghua gagal dimuat"
          message={current.error}
          onRetry={() => setRequest({ fetchPage, page, attempt: attempt + 1 })}
        />
      ) : items.length === 0 ? (
        <div className="empty-state">
          <p>{emptyText}</p>
          <Link to="/donghua-ongoing" className="btn">Lihat donghua terbaru</Link>
        </div>
      ) : (
        <div className="anime-grid">
          {items.map((item) => <AnimeCard key={item.slug} anime={{ ...item, provider: 'donghua' }} />)}
        </div>
      )}

      {(page > 1 || current?.hasMore) && (
        <Pagination page={page} hasMore={Boolean(current?.hasMore)} loading={loading} onChange={goTo} />
      )}
    </div>
  );
};

export default DonghuaListPage;
