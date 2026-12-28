import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { animeAPI } from '../services/api';
import ErrorPage from './ErrorPage';
import SkeletonGrid from './Skeleton';
import './Genres.css';

const GROUPS = [
  { label: 'Genre', test: () => true },
  { label: 'Season', test: ({ name }) => /(spring|summer|fall|winter|autumn)\s+\d{4}/i.test(name) },
  { label: 'Tahun', test: ({ name }) => /^\d{4}$/.test(name) },
];

/** The provider mixes genres, seasons and years in one list. */
const groupGenres = (list) => {
  const groups = GROUPS.map(({ label }) => ({ label, items: [] }));
  for (const item of new Map(list.map((g) => [g.slug, g])).values()) {
    groups[GROUPS.findLastIndex((g) => g.test(item))].items.push(item);
  }
  groups[2].items.sort((a, b) => b.name.localeCompare(a.name));
  return groups.filter((g) => g.items.length > 0);
};

const DonghuaGenres = () => {
  const [groups, setGroups] = useState(null);
  const [error, setError] = useState(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let mounted = true;
    animeAPI.getDonghuaGenres().then(
      (res) => { if (mounted) setGroups(groupGenres(res?.data ?? [])); },
      (err) => { if (mounted) setError(err.message); },
    );
    return () => { mounted = false; };
  }, [attempt]);

  if (error) return <ErrorPage title="Genre gagal dimuat" message={error} onRetry={() => { setError(null); setAttempt((n) => n + 1); }} />;
  return (
    <div className="main-container">
      <header className="page-header"><h1>Genre donghua</h1></header>
      {!groups ? <SkeletonGrid /> : groups.map(({ label, items }) => (
        <section key={label} aria-label={label}>
          {groups.length > 1 && <h2 className="section-title section-header">{label}</h2>}
          <div className="genres-grid">
            {items.map((g) => <Link key={g.slug} to={`/donghua-genre/${g.slug}`} className="genre-card">{g.name}</Link>)}
          </div>
        </section>
      ))}
    </div>
  );
};

export default DonghuaGenres;
