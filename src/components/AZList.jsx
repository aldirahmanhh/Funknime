import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { animeAPI } from '../services/api';
import { mergeAnimeLists } from '../utils/animeUtils';
import { animePath } from '../utils/titles';
import ErrorPage from './ErrorPage';
import LetterPicker from './LetterPicker';
import './AZList.css';

const flatten = (res) => (res?.data?.list ?? []).flatMap((group) =>
  (group.animeList ?? []).map((a) => ({ ...a, letter: String(group.startWith || a.title?.[0] || '#').toUpperCase() })));

const AZList = () => {
  const [anime, setAnime] = useState(null);
  const [error, setError] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const [letter, setLetter] = useState('A');
  const [filter, setFilter] = useState('');

  useEffect(() => {
    let mounted = true;
    Promise.allSettled([animeAPI.getUnlimited(), animeAPI.getListSamehadaku()]).then(([otakudesu, samehadaku]) => {
      if (!mounted) return;
      const list = mergeAnimeLists(flatten(otakudesu.value), flatten(samehadaku.value))
        .sort((a, b) => a.title.localeCompare(b.title));
      if (list.length > 0) setAnime(list);
      else setError(otakudesu.reason?.message ?? 'Sumber data tidak mengirim daftar judul.');
    });
    return () => { mounted = false; };
  }, [attempt]);

  const letters = useMemo(
    () => [...new Set(anime?.map((a) => a.letter))].sort((a, b) => (a === '#') - (b === '#') || a.localeCompare(b)),
    [anime],
  );
  const needle = filter.trim().toLowerCase();
  const visible = useMemo(
    () => (anime ?? []).filter((a) => (needle ? a.title.toLowerCase().includes(needle) : a.letter === letter)),
    [anime, letter, needle],
  );

  if (error) return <ErrorPage title="Daftar judul gagal dimuat" message={error} onRetry={() => { setError(null); setAttempt((n) => n + 1); }} />;
  return (
    <div className="main-container">
      <header className="page-header">
        <h1>Anime A–Z</h1>
        {anime && <p className="subtitle">{anime.length.toLocaleString('id-ID')} judul</p>}
      </header>
      {!anime ? (
        <div className="loading-container" role="status"><div className="spinner" aria-hidden="true" /><p>Memuat semua judul...</p></div>
      ) : (
        <>
          <input type="search" className="az-filter" value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Saring judul" aria-label="Saring judul" />
          <LetterPicker letters={letters} value={needle ? null : letter} onChange={(l) => { setLetter(l); setFilter(''); }} />
          {visible.length > 0 ? (
            <ul className="az-list">
              {visible.map((a) => (
                <li key={`${a.provider}:${a.animeId}`}><Link to={animePath(a.provider, a.animeId)}>{a.title}</Link></li>
              ))}
            </ul>
          ) : <div className="empty-state"><p>Tidak ada judul yang cocok.</p></div>}
        </>
      )}
    </div>
  );
};

export default AZList;
