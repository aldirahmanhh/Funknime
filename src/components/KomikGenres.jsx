import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { comicAPI } from '../services/api';
import ComicPagedGrid from './ComicPagedGrid';
import ErrorPage from './ErrorPage';
import SkeletonGrid from './Skeleton';
import './Genres.css';

const KomikGenres = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const selected = searchParams.get('genre') ?? '';
  const [genres, setGenres] = useState(null);
  const [error, setError] = useState(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const ctrl = new AbortController();
    comicAPI.getComicGenres({ signal: ctrl.signal }).then(
      setGenres,
      (err) => { if (!ctrl.signal.aborted) setError(err.message); },
    );
    return () => ctrl.abort();
  }, [attempt]);

  const fetchPage = useCallback((page, options) => comicAPI.getComicByGenre(selected, page, options), [selected]);
  const title = genres?.find((g) => g.slug === selected)?.title ?? selected;

  return (
    <div className="main-container">
      <header className="page-header"><h1>{selected ? `Komik ${title}` : 'Genre komik'}</h1></header>
      {genres ? (
        <div className="genres-grid" role="group" aria-label="Pilih genre">
          {genres.map((genre) => (
            <button key={genre.slug} type="button" className="genre-card" aria-pressed={selected === genre.slug}
              onClick={() => setSearchParams(selected === genre.slug ? {} : { genre: genre.slug })}>
              {genre.title}
            </button>
          ))}
        </div>
      ) : error ? (
        <ErrorPage title="Genre gagal dimuat" message={error} onRetry={() => { setError(null); setAttempt((n) => n + 1); }} />
      ) : !selected && <SkeletonGrid />}
      {selected && <ComicPagedGrid fetchPage={fetchPage} emptyText={`Tidak ada komik di genre ${title}.`} />}
    </div>
  );
};

export default KomikGenres;
