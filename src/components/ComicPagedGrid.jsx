import { usePagedList } from '../hooks/usePagedList';
import ComicCard from './ComicCard';
import ErrorPage from './ErrorPage';
import LoadMoreButton from './LoadMoreButton';
import SkeletonGrid from './Skeleton';

const keyOf = (comic) => comic.slug;

/** Comic list with load-more. Memoize `fetchPage`; a new identity starts over. */
const ComicPagedGrid = ({ fetchPage, emptyText }) => {
  const { items, hasMore, loading, error, loadNext, retry } = usePagedList(fetchPage, keyOf);

  if (items.length === 0) {
    if (loading) return <SkeletonGrid label="Memuat komik..." />;
    if (error) return <ErrorPage title="Komik gagal dimuat" message={error} onRetry={retry} />;
    return <div className="empty-state"><p>{emptyText}</p></div>;
  }
  return (
    <>
      <div className="anime-grid">{items.map((comic) => <ComicCard key={comic.slug} comic={comic} />)}</div>
      {hasMore && <LoadMoreButton loading={loading} error={error} onClick={loadNext} />}
    </>
  );
};

export default ComicPagedGrid;
