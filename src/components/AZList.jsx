import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { animeAPI } from '../services/api';
import { mergeAnimeLists } from '../utils/animeUtils';
import ErrorPage from './ErrorPage';
import './AZList.css';

const AZList = () => {
  const [allAnime, setAllAnime] = useState([]);
  const [letters, setLetters] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selectedLetter, setSelectedLetter] = useState(null);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const [otakRes, sameRes] = await Promise.all([
          animeAPI.getUnlimited().catch(() => null),
          animeAPI.getListSamehadaku().catch(() => null),
        ]);
        if (cancelled) return;
        if (!otakRes && !sameRes) throw new Error('Sumber data tidak bisa dihubungi. Coba lagi nanti.');

        const flatten = (res) => (res?.data?.list ?? []).flatMap((group) =>
          (group.animeList ?? []).map((a) => ({
            ...a,
            letter: String(group.startWith || a.title?.[0] || '#').toUpperCase(),
          })));

        const unified = mergeAnimeLists(flatten(otakRes), flatten(sameRes))
          .sort((a, b) => (a.title ?? '').localeCompare(b.title ?? ''));
        const sortedLetters = [...new Set(unified.map((a) => a.letter))].sort((a, b) =>
          (a === '#') - (b === '#') || a.localeCompare(b));

        setAllAnime(unified);
        setLetters(sortedLetters);
      } catch (err) {
        if (cancelled) return;
        setError(err?.message ?? 'Gagal memuat daftar A-Z');
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    return () => { cancelled = true; };
  }, []);

  const animeByLetter = useMemo(
    () => (selectedLetter == null ? allAnime : allAnime.filter((a) => a.letter === selectedLetter)),
    [allAnime, selectedLetter],
  );

  if (error != null && error !== '' && !loading) {
    return (
      <div className="main-container">
        <ErrorPage
          title="Daftar A-Z"
          message={`Gagal memuat daftar A-Z: ${error}`}
          hint="Server mungkin sedang bermasalah (mis. error 500). Coba lagi nanti."
          onRetry={() => window.location.reload()}
        />
      </div>
    );
  }

  return (
    <div className="az-list-page main-container">
      <header className="page-header">
        <h1>Daftar A-Z</h1>
        <p className="subtitle">Jelajahi anime berdasarkan abjad</p>
      </header>

      {loading ? (
        <div className="loading-container">
          <div className="spinner" aria-hidden />
          <p>Memuat daftar A-Z...</p>
        </div>
      ) : (
        <>
          <div className="az-letters">
            <button
              type="button"
              className="az-letter-btn"
              onClick={() => setSelectedLetter(null)}
              aria-pressed={selectedLetter == null}
            >
              All
            </button>
            {letters.map((letter, idx) => (
              <button
                key={idx}
                type="button"
                className="az-letter-btn"
                onClick={() => setSelectedLetter(letter)}
                aria-pressed={selectedLetter === letter}
                aria-label={`Anime huruf ${letter}`}
              >
                {letter}
              </button>
            ))}
          </div>

          {selectedLetter != null && animeByLetter.length === 0 && (
            <div className="az-result-count">Tidak ada anime untuk &quot;{selectedLetter}&quot;.</div>
          )}

          {animeByLetter.length > 0 && (
            <section className="az-results-section">
              <div className="az-result-count">
                {selectedLetter == null ? 'Semua anime' : `Anime — ${selectedLetter}`} &middot; {animeByLetter.length} anime
              </div>
              <ul className="az-anime-list" aria-label="Daftar anime">
                {animeByLetter.map((anime, idx) => {
                  const id = anime.animeId ?? anime.slug ?? idx;
                  const title = anime.title ?? anime.name ?? `Anime ${idx + 1}`;
                  const providers = Array.isArray(anime.providers) ? anime.providers : (anime.provider ? [anime.provider] : []);
                  const hasOtak = providers.includes('otakudesu');
                  const hasSame = providers.includes('samehadaku');
                  const primaryProvider = hasOtak ? 'otakudesu' : (hasSame ? 'samehadaku' : (providers[0] || 'otakudesu'));

                  return (
                    <li key={`${primaryProvider}:${id}`}>
                      <Link to={`/anime/${primaryProvider}/${id}`} className="az-anime-row">
                        <span className="az-anime-title">{title}</span>
                        <span className="az-anime-providers">
                          {hasOtak && <span className="chip" style={{ fontSize: '0.625rem', padding: '1px 6px' }}>Otakudesu</span>}
                          {hasSame && <span className="chip" style={{ fontSize: '0.625rem', padding: '1px 6px' }}>Samehadaku</span>}
                        </span>
                        <span className="az-anime-arrow" aria-hidden><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m9 18 6-6-6-6"/></svg></span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}
        </>
      )}
    </div>
  );
};

export default AZList;
