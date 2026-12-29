import { Link, useSearchParams } from 'react-router-dom';
import { useUserData } from '../hooks/useUserData';
import { recoverPoster } from '../services/posters';
import { watchPath } from '../utils/continueList';
import { formatTime } from '../utils/historyFactory';
import { komikHistory } from '../utils/komikHistory';
import { animeHistory, donghuaHistory } from '../utils/watchHistory';
import Icon from './Icon';
import PosterCard from './PosterCard';

const videoCard = (kind) => (item) => ({
  key: item.episodeId,
  to: watchPath(item.episodeId, kind === 'donghua' ? kind : item.provider),
  slug: item.animeId,
  title: item.animeTitle || item.episodeTitle,
  meta: [item.episodeTitle?.match(/episode\s*\d+/i)?.[0] ?? item.episodeTitle, formatTime(item.currentTime)].filter(Boolean).join(' · '),
  progress: item.duration > 0 ? Math.min(item.currentTime / item.duration, 1) : 0,
});
const comicCard = (item) => ({
  key: item.komikSlug,
  slug: item.komikSlug,
  to: `/komik/read/${item.chapterSlug}`,
  state: { komikSlug: item.komikSlug },
  title: item.komikTitle || item.chapterTitle,
  meta: [item.chapterTitle?.match(/chapter\s*[\d.-]+/i)?.[0], item.totalImages > 0 && `hal ${(item.lastPageIndex ?? 0) + 1}/${item.totalImages}`].filter(Boolean).join(' · '),
  progress: Math.min((item.scrollProgress ?? 0) / 100, 1),
});

const TABS = {
  anime: { label: 'Anime', store: animeHistory, card: videoCard('anime'), browse: '/ongoing', empty: 'Belum ada anime yang kamu tonton.' },
  donghua: { label: 'Donghua', store: donghuaHistory, card: videoCard('donghua'), browse: '/donghua-ongoing', empty: 'Belum ada donghua yang kamu tonton.' },
  komik: { label: 'Komik', store: komikHistory, card: comicCard, browse: '/komik', empty: 'Belum ada komik yang kamu baca.' },
};
const readAll = () => Object.fromEntries(Object.entries(TABS).map(([id, t]) => [id, t.store.getHistory()]));

const WatchHistory = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const all = useUserData(readAll);
  const tab = Object.hasOwn(TABS, searchParams.get('tab') ?? '') ? searchParams.get('tab') : 'anime';
  const { label, store, card, browse, empty } = TABS[tab];
  const items = all[tab];

  const clear = () => {
    if (window.confirm(`Hapus semua riwayat ${label.toLowerCase()}? Ini tidak bisa dibatalkan.`)) store.clearHistory();
  };

  return (
    <div className="main-container">
      <header className="page-header"><h1>Riwayat</h1></header>
      <div className="filter-tabs" role="group" aria-label="Jenis riwayat">
        {Object.entries(TABS).map(([id, t]) => (
          <button key={id} type="button" className={`filter-tab${id === tab ? ' active' : ''}`} aria-pressed={id === tab} onClick={() => setSearchParams({ tab: id }, { replace: true })}>
            {t.label} <span className="num">{all[id].length}</span>
          </button>
        ))}
      </div>
      {items.length > 0 ? (
        <>
          <div className="anime-grid">
            {items.map((item) => {
              const { key, ...props } = card(item);
              const { poster, provider } = item;
              return <PosterCard key={key} kind={tab} poster={poster} onPosterMissing={() => recoverPoster(tab, { ...props, poster, provider })} {...props} />;
            })}
          </div>
          <div className="load-more">
            <button type="button" className="btn" onClick={clear}><Icon name="close" size={16} /> Hapus riwayat {label.toLowerCase()}</button>
          </div>
        </>
      ) : (
        <div className="empty-state">
          <div className="empty-state-icon" aria-hidden="true"><Icon name="history" size={28} /></div>
          <p>{empty}</p>
          <Link to={browse} className="btn btn-primary">Lihat {label.toLowerCase()}</Link>
        </div>
      )}
    </div>
  );
};

export default WatchHistory;
