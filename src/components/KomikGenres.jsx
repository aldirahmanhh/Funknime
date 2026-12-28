import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { comicAPI } from '../services/api';
import ComicPagedGrid from './ComicPagedGrid';
import ErrorPage from './ErrorPage';
import Icon from './Icon';
import './KomikGenres.css';

const KomikGenres = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const selected = searchParams.get('genre') ?? '';
  const [genres, setGenres] = useState(null);
  const [error, setError] = useState(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const ctrl = new AbortController();
    comicAPI.getComicGenres({ signal: ctrl.signal }).then(
      (list) => { setGenres(list); setError(null); },
      (err) => { if (err?.name !== 'AbortError') setError(err?.message ?? 'Gagal memuat genre'); },
    );
    return () => ctrl.abort();
  }, [attempt]);

  const fetchPage = useCallback((page, options) => comicAPI.getComicByGenre(selected, page, options), [selected]);
  const select = (slug) => setSearchParams(slug ? { genre: slug } : {}, { replace: true });

  const title = genres?.find((g) => g.slug === selected)?.title ?? selected;

  return (
    <div className="kg-page main-container">
      <header className="page-header kg-hero">
        <h1 className="main-title">Genre Komik</h1>
        <p className="subtitle">
          {genres ? `${genres.length} genre tersedia` : 'Temukan komik berdasarkan genre'}
        </p>
      </header>

      {genres ? (
        <div className="kg-genre-grid" role="group" aria-label="Pilih genre">
          {genres.map((genre) => {
            const active = selected === genre.slug;
            return (
              <button
                key={genre.slug}
                type="button"
                className={`filter-tab kg-genre-btn${active ? ' active' : ''}`}
                onClick={() => select(active ? '' : genre.slug)}
                aria-pressed={active}
              >
                {genre.title}
              </button>
            );
          })}
        </div>
      ) : error ? (
        <ErrorPage title="Gagal memuat genre" message={error} onRetry={() => setAttempt((n) => n + 1)} />
      ) : (
        <div className="loading-container" role="status"><div className="spinner" /><p>Memuat genre...</p></div>
      )}

      {selected ? (
        <section className="kg-result-section">
          <div className="section-header">
            <h2 className="section-title">{title}</h2>
            <button type="button" className="btn btn-ghost btn--sm" onClick={() => select('')}>
              <Icon name="close" size={14} /> Hapus
            </button>
          </div>
          <ComicPagedGrid fetchPage={fetchPage} emptyText={`Tidak ada komik di genre ${title}.`} />
        </section>
      ) : genres && (
        <p className="kg-hint empty-state">Pilih genre di atas untuk melihat komik.</p>
      )}
    </div>
  );
};

export default KomikGenres;
