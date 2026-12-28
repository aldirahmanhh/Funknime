import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { animeAPI } from '../services/api';
import { mergeAnimeLists, providerHintOf } from '../utils/animeUtils';
import AnimeCard from './AnimeCard';
import ErrorPage from './ErrorPage';
import { SkeletonAnimeGrid } from './Skeleton';
import './Genres.css';

const genreSlug = (g) => g.otakSlug ?? g.sameId;

const Genres = () => {
  const [genres, setGenres] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  // The genre lives in the URL, so links from detail pages and refreshes work.
  const [searchParams, setSearchParams] = useSearchParams();
  const genreParam = searchParams.get('genre');
  const selectedGenre = useMemo(
    () => (genreParam && genres.find((g) => g.otakSlug === genreParam || g.sameId === genreParam)) || null,
    [genres, genreParam],
  );
  const [result, setResult] = useState(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const [otak, same] = await Promise.all([
          animeAPI.getGenres('otakudesu').catch(() => null),
          animeAPI.getGenres('samehadaku').catch(() => null),
        ]);
        if (cancelled) return;
        if (!otak && !same) throw new Error('Sumber data tidak bisa dihubungi.');

        const normalizeList = (data, provider) => {
          const raw = data?.data?.genreList ?? data?.genreList ?? (Array.isArray(data) ? data : []);
          if (!Array.isArray(raw)) return [];
          return raw.map((g) => ({
            ...g,
            title: g.title || g.name || '',
            provider,
            providers: [provider],
          }));
        };

        const otakList = normalizeList(otak, 'otakudesu');
        const sameList = same ? normalizeList(same, 'samehadaku') : [];

        const map = new Map();
        const normKey = (name) => (name || '').toString().toLowerCase().trim();

        [...otakList, ...sameList].forEach((g) => {
          const key = normKey(g.title);
          const existing = map.get(key);
          if (existing) {
            const providers = Array.from(new Set([...(existing.providers || []), ...(g.providers || [])]));
            map.set(key, {
              ...existing, ...g, providers,
              otakSlug: existing.otakSlug || (g.provider === 'otakudesu' ? g.genreId : null),
              sameId: existing.sameId || (g.provider === 'samehadaku' ? g.genreId : null),
            });
          } else {
            map.set(key, {
              ...g, providers: g.providers,
              otakSlug: g.provider === 'otakudesu' ? g.genreId : null,
              sameId: g.provider === 'samehadaku' ? g.genreId : null,
            });
          }
        });

        setGenres(Array.from(map.values()).sort((a, b) => (a.title || '').localeCompare(b.title || '')));
      } catch (err) {
        if (!cancelled) setError(String(err?.message || err));
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (!selectedGenre) return undefined;
    const ctrl = new AbortController();
    const options = { signal: ctrl.signal };
    const { otakSlug, sameId } = selectedGenre;
    const none = Promise.resolve(null);
    Promise.allSettled([
      otakSlug ? animeAPI.getAnimeByGenre(otakSlug, 'otakudesu', options) : none,
      sameId ? animeAPI.getAnimeByGenre(sameId, 'samehadaku', options) : none,
    ]).then(([otak, same]) => {
      if (ctrl.signal.aborted) return;
      const items = mergeAnimeLists(otak.value?.data?.animeList, same.value?.data?.animeList);
      const failure = otak.reason ?? same.reason;
      setResult({ genre: selectedGenre, items, error: items.length === 0 ? failure?.message : null });
    });
    return () => ctrl.abort();
  }, [selectedGenre, attempt]);

  const current = result?.genre === selectedGenre ? result : null;
  const animeByGenre = current?.items ?? [];
  const genreLoading = !current;
  const select = (genre) => { setResult(null); setSearchParams(genre ? { genre: genreSlug(genre) } : {}); };

  if (error && !loading) {
    return (
      <div className="main-container">
        <ErrorPage title="Jelajahi Genre" message={`Gagal memuat genre: ${error}`} hint="Coba lagi nanti." onRetry={() => window.location.reload()} />
      </div>
    );
  }

  return (
    <div className="genres-page main-container">
      <header className="page-header">
        <h1>Jelajahi Genre</h1>
        <p className="subtitle">
          {genres.length > 0
            ? `${genres.length} genre tersedia dari Otakudesu & Samehadaku`
            : 'Temukan anime berdasarkan genre favorit'}
        </p>
      </header>

      {loading ? (
        <div className="loading-container"><div className="spinner" /><p>Memuat genre...</p></div>
      ) : (
        <>
          <div className="genres-grid">
            {genres.map((genre, idx) => {
              const hasBoth = genre.providers?.length > 1;
              const isSelected = selectedGenre === genre;
              return (
                <button
                  key={idx}
                  type="button"
                  className={`genre-card${isSelected ? ' genre-card--active' : ''}`}
                  onClick={() => select(isSelected ? null : genre)}
                  aria-pressed={isSelected}
                >
                  <span className="genre-card-name">{genre.title || genre.name}</span>
                  {hasBoth && <span className="genre-card-badge" aria-label="Tersedia di kedua provider">2P</span>}
                </button>
              );
            })}
          </div>

          {selectedGenre && (
            <section className="genres-result-section">
              <div className="section-header genres-result-header">
                <div className="genres-result-title-group">
                  <h2 className="section-title">{selectedGenre.title}</h2>
                  <span className="num" style={{ color: 'var(--text-secondary)', fontSize: 'var(--text-sm)' }}>
                    {genreLoading ? '…' : `${animeByGenre.length} anime`}
                  </span>
                </div>
                <button
                  type="button"
                  className="btn btn-secondary btn--sm"
                  onClick={() => select(null)}
                  aria-label="Hapus filter genre"
                >
                  Hapus
                </button>
              </div>

              {genreLoading ? (
                <SkeletonAnimeGrid count={12} />
              ) : current.error ? (
                <ErrorPage title="Gagal memuat genre" message={current.error} onRetry={() => { setResult(null); setAttempt((n) => n + 1); }} />
              ) : animeByGenre.length === 0 ? (
                <div className="empty-state">
                  <p>Tidak ada anime di genre <strong>{selectedGenre.title}</strong>.</p>
                </div>
              ) : (
                <div className="anime-grid">
                  {animeByGenre.map((anime, idx) => (
                    <AnimeCard
                      key={`${anime.provider}:${anime.animeId ?? idx}`}
                      anime={anime}
                      index={idx}
                      providerHint={providerHintOf(anime)}
                    />
                  ))}
                </div>
              )}
            </section>
          )}
        </>
      )}
    </div>
  );
};

export default Genres;
