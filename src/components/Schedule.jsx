import { useEffect, useState } from 'react';
import { animeAPI } from '../services/api';
import { mergeAnimeLists } from '../utils/animeUtils';
import { DAY_NAMES, todayName } from '../utils/days';
import { animePath, scoreText } from '../utils/titles';
import ErrorPage from './ErrorPage';
import PosterCard from './PosterCard';
import SkeletonGrid from './Skeleton';

// Samehadaku spells Friday "Jumaat".
const dayName = (day) => (day === 'Jumaat' ? 'Jumat' : day);

const groupByDay = (days) => new Map(
  (Array.isArray(days) ? days : []).filter((d) => d?.day).map((d) => [dayName(d.day), d.anime_list ?? d.animeList ?? []]),
);

const mergeSchedules = (otakudesu, samehadaku) => {
  const primary = groupByDay(otakudesu?.data);
  const secondary = groupByDay(samehadaku?.data?.days);
  return DAY_NAMES.map((day) => ({
    day,
    animeList: mergeAnimeLists(
      (primary.get(day) ?? []).map((a) => ({ ...a, animeId: a.animeId ?? a.slug })),
      secondary.get(day) ?? [],
    ),
  }));
};

const Schedule = () => {
  const [result, setResult] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const [day, setDay] = useState(todayName);

  useEffect(() => {
    let mounted = true;
    Promise.allSettled([animeAPI.getSchedule(), animeAPI.getScheduleSamehadaku()]).then(([otakudesu, samehadaku]) => {
      if (!mounted) return;
      const failed = otakudesu.status === 'rejected' && samehadaku.status === 'rejected';
      setResult(failed
        ? { attempt, error: otakudesu.reason.message }
        : { attempt, days: mergeSchedules(otakudesu.value, samehadaku.value) });
    });
    return () => { mounted = false; };
  }, [attempt]);

  const current = result?.attempt === attempt ? result : null;
  if (current?.error) return <ErrorPage title="Jadwal gagal dimuat" message={current.error} onRetry={() => setAttempt((n) => n + 1)} />;

  const list = current?.days.find((d) => d.day === day).animeList ?? [];
  return (
    <div className="main-container">
      <header className="page-header"><h1>Jadwal tayang</h1></header>
      <div className="filter-tabs" role="group" aria-label="Hari">
        {DAY_NAMES.map((name) => (
          <button key={name} type="button" className={`filter-tab${name === day ? ' active' : ''}`} aria-pressed={name === day} onClick={() => setDay(name)}>
            {name === todayName() ? `Hari ini, ${name}` : name}
          </button>
        ))}
      </div>
      {!current ? <SkeletonGrid /> : list.length === 0 ? (
        <div className="empty-state"><p>Tidak ada anime yang terjadwal di hari {day}.</p></div>
      ) : (
        <div className="anime-grid">
          {list.map((a) => (
            <PosterCard
              key={`${a.provider}:${a.animeId}`}
              to={animePath(a.provider, a.animeId)}
              title={a.title}
              poster={a.poster}
              score={scoreText(a.score)}
              meta={/\d/.test(a.estimation ?? '') ? `Pukul ${a.estimation}` : null}
            />
          ))}
        </div>
      )}
    </div>
  );
};

export default Schedule;
