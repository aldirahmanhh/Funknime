import { useEffect, useRef, useState } from 'react';
import { animeAPI } from '../services/api';
import { SkeletonAnimeGrid } from './Skeleton';
import AnimeCard from './AnimeCard';
import ErrorPage from './ErrorPage';
import { mergeAnimeLists, providerHintOf } from '../utils/animeUtils';
import './Schedule.css';

const DAY_ORDER = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

// Samehadaku spells Friday "Jumaat".
const dayName = (day) => (day === 'Jumaat' ? 'Jumat' : day);

const groupByDay = (days) => {
  const byDay = new Map();
  (Array.isArray(days) ? days : []).forEach((d) => {
    if (d?.day) byDay.set(dayName(d.day), d.anime_list ?? d.animeList ?? []);
  });
  return byDay;
};

const mergeSchedules = (otakudesu, samehadaku) => {
  const primary = groupByDay(otakudesu?.data);
  const secondary = groupByDay(samehadaku?.data?.days);
  const names = new Set([...DAY_ORDER, ...primary.keys(), ...secondary.keys()]);
  return [...names]
    .map((day) => ({
      day,
      animeList: mergeAnimeLists(
        (primary.get(day) ?? []).map((a) => ({ ...a, animeId: a.animeId ?? a.slug })),
        secondary.get(day) ?? [],
      ),
    }))
    .filter((d) => d.animeList.length > 0);
};

const Schedule = () => {
  const [scheduleData, setScheduleData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [activeDay, setActiveDay] = useState(null);
  const dayRefs = useRef({});
  const tabsRef = useRef(null);

  const todayName = DAY_ORDER[new Date().getDay()];

  useEffect(() => {
    const fetchSchedule = async () => {
      try {
        const [otakudesu, samehadaku] = await Promise.allSettled([
          animeAPI.getSchedule(),
          animeAPI.getScheduleSamehadaku(),
        ]);
        if (otakudesu.status === 'rejected' && samehadaku.status === 'rejected') throw otakudesu.reason;
        const mergedDays = mergeSchedules(otakudesu.value, samehadaku.value);
        setScheduleData({ data: mergedDays });

        // Default active = today if present, else first day
        const todayPresent = mergedDays.find(d => d.day === todayName);
        setActiveDay(todayPresent ? todayName : (mergedDays[0]?.day ?? null));
      } catch (err) {
        const msg = (err?.message ?? String(err)) || 'Gagal memuat jadwal';
        setError(String(msg));
      } finally {
        setLoading(false);
      }
    };
    fetchSchedule();
  }, [todayName]);

  const scrollToDay = (day) => {
    setActiveDay(day);
    const el = dayRefs.current[day];
    if (el) {
      const offset = 80; // account for sticky tabs height
      const top = el.getBoundingClientRect().top + window.scrollY - offset;
      window.scrollTo({ top, behavior: 'smooth' });
    }
    // scroll tab into view
    if (tabsRef.current) {
      const btn = tabsRef.current.querySelector(`[data-day="${day}"]`);
      btn?.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
    }
  };

  if (loading) {
    return (
      <div className="schedule-page main-container">
        <header className="page-header">
          <div className="skeleton skeleton-text" style={{ height: 40, width: 200 }} />
          <div className="skeleton skeleton-text" style={{ height: 20, width: 320, marginTop: 8 }} />
        </header>
        <div className="schedule-summary-grid">
          {DAY_ORDER.map(d => (
            <div key={d} className="skeleton" style={{ height: 44, width: 90, borderRadius: 10, flexShrink: 0 }} />
          ))}
        </div>
        <section className="section">
          <SkeletonAnimeGrid count={6} />
        </section>
      </div>
    );
  }

  if (error != null && error !== '') {
    return (
      <div className="main-container">
        <ErrorPage
          title="Jadwal Tayang"
          message={`Gagal memuat jadwal: ${error}`}
          hint="Server mungkin sedang bermasalah. Coba lagi nanti."
          onRetry={() => window.location.reload()}
        />
      </div>
    );
  }

  const days = Array.isArray(scheduleData?.data) ? scheduleData.data : [];

  return (
    <div className="schedule-page main-container">
      <header className="page-header">
        <h1>Jadwal Tayang</h1>
        <p className="subtitle">Anime yang tayang per hari — hari ini: <strong>{todayName}</strong></p>
      </header>

      {/* Sticky day pills */}
      {days.length > 0 && (
        <div className="schedule-tabs-wrapper" role="navigation" aria-label="Navigasi hari">
          <div className="schedule-day-grid" ref={tabsRef}>
            {days.map((dayItem) => {
              const isToday = dayItem.day === todayName;
              const isActive = dayItem.day === activeDay;
              const count = (dayItem.animeList ?? []).length;
              return (
                <button
                  key={dayItem.day}
                  type="button"
                  data-day={dayItem.day}
                  className={`schedule-day-pill${isActive ? ' schedule-day-pill--active' : ''}${isToday ? ' schedule-day-pill--today' : ''}`}
                  onClick={() => scrollToDay(dayItem.day)}
                  aria-pressed={isActive}
                  aria-current={isToday ? 'date' : undefined}
                >
                  {isToday && <span className="schedule-day-pill-dot" aria-hidden="true" />}
                  <span className="schedule-day-pill-name">{dayItem.day}</span>
                  <span className="schedule-day-pill-count">{count}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {days.length > 0 ? (
        days.map((dayItem) => {
          const { day, animeList: list } = dayItem;
          const isToday = day === todayName;
          return (
            <section
              key={day}
              className="schedule-day-section section"
              ref={el => { dayRefs.current[day] = el; }}
            >
              <div className="section-header schedule-section-header">
                <h2 className="section-title">
                  {isToday && <span className="text-eyebrow" style={{ color: 'var(--accent-text)', marginRight: 'var(--space-2)' }}>Hari ini</span>}
                  {day}
                </h2>
                <span className="num" style={{ color: 'var(--text-secondary)', fontSize: 'var(--text-sm)' }}>{list.length} anime</span>
              </div>
              <div className="anime-grid">
                {list.map((anime, i) => {
                  return (
                    <AnimeCard
                      key={anime.animeId ?? anime.slug ?? i}
                      anime={anime}
                      index={i}
                      providerHint={providerHintOf(anime)}
                    />
                  );
                })}
              </div>
            </section>
          );
        })
      ) : (
        <div className="empty-state">
          <p>Belum ada data jadwal.</p>
        </div>
      )}
    </div>
  );
};

export default Schedule;
