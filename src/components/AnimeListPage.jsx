import { useCallback, useEffect, useRef } from 'react';
import { usePagedList } from '../hooks/usePagedList';
import AnimeCard from './AnimeCard';
import ErrorPage from './ErrorPage';
import LoadMoreButton from './LoadMoreButton';
import SkeletonGrid from './Skeleton';

const keyOf = (anime) => `${anime.provider}:${anime.animeId ?? anime.slug}`;

/** Infinite anime list merged from several providers. */
const AnimeListPage = ({ title, fetchPage }) => {
  const { items, hasMore, loading, error, loadNext, retry } = usePagedList(fetchPage, keyOf);

  // Auto-load near the end of the list. An error stops the observer so a dead
  // provider is not hammered; the button below then acts as manual retry.
  const observer = useRef(null);
  const sentinelRef = useCallback((node) => {
    observer.current?.disconnect();
    if (!node) return;
    observer.current = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) loadNext();
    }, { rootMargin: '600px' });
    observer.current.observe(node);
  }, [loadNext]);
  useEffect(() => () => observer.current?.disconnect(), []);

  if (error && items.length === 0) return <ErrorPage title="Daftar gagal dimuat" message={error} onRetry={retry} />;
  return (
    <div className="main-container">
      <header className="page-header"><h1>{title}</h1></header>
      <section aria-busy={loading}>
        {items.length > 0 ? (
          <div className="anime-grid">{items.map((anime) => <AnimeCard key={keyOf(anime)} anime={anime} />)}</div>
        ) : loading ? <SkeletonGrid /> : (
          <div className="empty-state"><p>Belum ada anime untuk ditampilkan.</p></div>
        )}
      </section>
      {items.length > 0 && hasMore && (
        <div ref={loading || error ? undefined : sentinelRef}>
          <LoadMoreButton loading={loading} error={error} onClick={loadNext} />
        </div>
      )}
      {items.length > 0 && !hasMore && !loading && <p className="end-message">Semua judul sudah tampil.</p>}
    </div>
  );
};

export default AnimeListPage;
