import { useCallback, useEffect, useRef } from 'react';
import { SkeletonAnimeGrid } from './Skeleton';
import AnimeCard from './AnimeCard';
import ErrorPage from './ErrorPage';
import LoadMoreButton from './LoadMoreButton';
import { usePagedList } from '../hooks/usePagedList';
import { providerHintOf } from '../utils/animeUtils';

const keyOf = (anime) => `${anime.provider}:${anime.animeId ?? anime.slug}`;

/** Infinite anime list merged from several providers. */
const AnimeListPage = ({ title, subtitle, status, fetchPage }) => {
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

  if (error && items.length === 0) {
    return <ErrorPage title={title} message={error} onRetry={retry} />;
  }

  return (
    <div className="anime-list-page main-container">
      <header className="page-header">
        <h1>{title}</h1>
        <p className="subtitle">{subtitle}</p>
      </header>

      <section className="section" aria-busy={loading}>
        {items.length > 0 ? (
          <div className="anime-grid">
            {items.map((anime, idx) => (
              <AnimeCard
                key={keyOf(anime)}
                anime={anime}
                index={idx}
                statusOverride={status}
                providerHint={providerHintOf(anime)}
              />
            ))}
          </div>
        ) : loading ? <SkeletonAnimeGrid count={12} /> : (
          <div className="empty-state"><p>Belum ada anime untuk ditampilkan.</p></div>
        )}
      </section>

      {items.length > 0 && hasMore && (
        <div ref={loading || error ? undefined : sentinelRef}>
          <LoadMoreButton loading={loading} error={error} onClick={loadNext} />
        </div>
      )}
      {items.length > 0 && !hasMore && !loading && (
        <div className="end-message"><p>Semua anime sudah ditampilkan</p></div>
      )}
    </div>
  );
};

export default AnimeListPage;
