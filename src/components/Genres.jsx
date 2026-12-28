import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { animeAPI } from '../services/api';
import { mergeAnimeLists } from '../utils/animeUtils';
import AnimeCard from './AnimeCard';
import ErrorPage from './ErrorPage';
import SkeletonGrid from './Skeleton';
import './Genres.css';

const genreList = (res) => res?.data?.genreList ?? [];

/** One entry per genre name, with the id each provider uses for it. */
const mergeGenres = (otakudesu, samehadaku) => {
  const byName = new Map();
  const add = (field) => ({ title, genreId }) => {
    const key = title.toLowerCase().trim();
    byName.set(key, { title, ...byName.get(key), [field]: genreId });
  };
  otakudesu.forEach(add('otakudesu'));
  samehadaku.forEach(add('samehadaku'));
  return [...byName.values()].sort((a, b) => a.title.localeCompare(b.title));
};

const GenreResults = ({ genre }) => {
  const [result, setResult] = useState(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const ctrl = new AbortController();
    Promise.allSettled(['otakudesu', 'samehadaku'].map((provider) =>
      (genre[provider] ? animeAPI.getAnimeByGenre(genre[provider], provider, { signal: ctrl.signal }) : null),
    )).then((settled) => {
      if (ctrl.signal.aborted) return;
      const items = mergeAnimeLists(...settled.map((r) => r.value?.data?.animeList));
      setResult({ items, error: items.length === 0 ? settled.find((r) => r.reason)?.reason.message : null });
    });
    return () => ctrl.abort();
  }, [genre, attempt]);

  if (!result) return <SkeletonGrid />;
  if (result.error) return <ErrorPage title="Genre gagal dimuat" message={result.error} onRetry={() => { setResult(null); setAttempt((n) => n + 1); }} />;
  if (result.items.length === 0) return <div className="empty-state"><p>Belum ada anime di genre ini.</p></div>;
  return <div className="anime-grid">{result.items.map((a) => <AnimeCard key={`${a.provider}:${a.animeId}`} anime={a} />)}</div>;
};

const Genres = () => {
  const [genres, setGenres] = useState(null);
  const [error, setError] = useState(null);
  const [attempt, setAttempt] = useState(0);
  // The genre lives in the URL, so links from detail pages and refreshes work.
  const [searchParams, setSearchParams] = useSearchParams();
  const param = searchParams.get('genre');
  const selected = param ? genres?.find((g) => g.otakudesu === param || g.samehadaku === param) : null;

  useEffect(() => {
    let mounted = true;
    Promise.allSettled([animeAPI.getGenres('otakudesu'), animeAPI.getGenres('samehadaku')]).then(([otakudesu, samehadaku]) => {
      if (!mounted) return;
      const list = mergeGenres(genreList(otakudesu.value), genreList(samehadaku.value));
      if (list.length > 0) setGenres(list);
      else setError(otakudesu.reason?.message ?? 'Sumber data tidak mengirim genre.');
    });
    return () => { mounted = false; };
  }, [attempt]);

  if (error) return <ErrorPage title="Genre gagal dimuat" message={error} onRetry={() => { setError(null); setAttempt((n) => n + 1); }} />;
  return (
    <div className="main-container">
      <header className="page-header"><h1>{selected ? `Anime ${selected.title}` : 'Genre anime'}</h1></header>
      {!genres ? <SkeletonGrid /> : (
        <div className="genres-grid" role="group" aria-label="Pilih genre">
          {genres.map((genre) => (
            <button key={genre.title} type="button" className="genre-card" aria-pressed={genre === selected}
              onClick={() => setSearchParams(genre === selected ? {} : { genre: genre.otakudesu ?? genre.samehadaku })}>
              {genre.title}
            </button>
          ))}
        </div>
      )}
      {selected && <GenreResults key={selected.title} genre={selected} />}
    </div>
  );
};

export default Genres;
