import { ComicGrid } from './ComicCard';
import ErrorPage from './ErrorPage';
import LoadMoreButton from './LoadMoreButton';
import { SkeletonAnimeGrid } from './Skeleton';
import { usePagedList } from '../hooks/usePagedList';

const keyOf = (comic) => comic.slug;

/** Comic list with load-more. Memoize `fetchPage`; a new identity starts over. */
const ComicPagedGrid = ({ fetchPage, emptyText }) => {
  const { items, hasMore, loading, error, loadNext, retry } = usePagedList(fetchPage, keyOf);

  if (items.length === 0) {
    if (loading) {
      return (
        <div role="status">
          <SkeletonAnimeGrid count={12} />
          <span className="visually-hidden">Memuat komik...</span>
        </div>
      );
    }
    if (error) return <ErrorPage title="Gagal memuat komik" message={error} onRetry={retry} />;
    return <div className="empty-state"><p>{emptyText}</p></div>;
  }
  return (
    <>
      <ComicGrid comics={items} />
      {hasMore && <LoadMoreButton loading={loading} error={error} onClick={loadNext} />}
    </>
  );
};

export default ComicPagedGrid;
