import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { getBookmarks, removeBookmark } from '../utils/bookmarks';
import ComicImage from './ComicImage';
import DonghuaPoster from './DonghuaPoster';
import Icon from './Icon';
import './Bookmark.css';

const TAB_LABELS = { anime: 'Anime', donghua: 'Donghua', komik: 'Komik' };
const TAB_SUBTITLES = {
  anime: 'Anime yang kamu simpan untuk ditonton nanti.',
  donghua: 'Donghua yang kamu simpan untuk ditonton nanti.',
  komik: 'Komik yang kamu simpan untuk dibaca nanti.',
};
const TAB_BROWSE = {
  anime: { text: 'Browse Anime', to: '/ongoing' },
  donghua: { text: 'Browse Donghua', to: '/donghua-ongoing' },
  komik: { text: 'Browse Komik', to: '/komik' },
};

const Bookmark = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const tab = searchParams.get('tab');
  const active = TAB_LABELS[tab] ? tab : 'anime';
  const [items, setItems] = useState(() => getBookmarks(active));

  // Refresh list on tab switch — legitimate setState in effect
  useEffect(() => { setItems(getBookmarks(active)); }, [active]);

  const handleTab = (t) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set('tab', t);
    setSearchParams(params);
  };

  const handleRemove = (id) => {
    removeBookmark(active, id);
    setItems(getBookmarks(active));
  };

  const counts = {
    anime: getBookmarks('anime').length,
    donghua: getBookmarks('donghua').length,
    komik: getBookmarks('komik').length,
  };

  return (
    <div className="main-container">
      <header className="page-header">
        <h1>Bookmark</h1>
        <p className="subtitle">{TAB_SUBTITLES[active]}</p>
      </header>

      <div className="filter-tabs" role="group" aria-label="Filter bookmark">
        {Object.keys(TAB_LABELS).map((t) => (
          <button
            key={t}
            type="button"
            aria-pressed={active === t}
            className={`filter-tab${active === t ? ' filter-tab--active active' : ''}`}
            onClick={() => handleTab(t)}
          >
            {TAB_LABELS[t]} ({counts[t]})
          </button>
        ))}
      </div>

      {items.length === 0 ? (
        <div className="empty-state">
          <div className="empty-state-icon"><Icon name="bookmark" size={28} /></div>
          <p>Belum ada bookmark {TAB_LABELS[active].toLowerCase()}.</p>
          <Link to={TAB_BROWSE[active].to} className="btn btn-primary" style={{ marginTop: 'var(--space-4)' }}>
            {TAB_BROWSE[active].text}
          </Link>
        </div>
      ) : (
        <div className="anime-grid">
          {items.map((item) => (
            <div key={item.id} className="bookmark-card">
              <Link to={item.url || '#'} className="anime-card card" title={item.title}>
                <div className="card-image-wrapper">
                  {active === 'komik' ? (
                    <ComicImage src={item.poster} title={item.title} className="poster" />
                  ) : active === 'donghua' ? (
                    <DonghuaPoster slug={item.id} src={item.poster} title={item.title} />
                  ) : item.poster && (
                    <img
                      src={item.poster}
                      alt={`${item.title} poster`}
                      className="poster"
                      loading="lazy"
                      decoding="async"
                      referrerPolicy="no-referrer"
                    />
                  )}
                  <div className="card-overlay">
                    <span className="play-icon" aria-hidden>
                      <Icon name={active === 'komik' ? 'book' : 'play'} size={20} />
                    </span>
                  </div>
                </div>
                <div className="anime-info">
                  <h3>{item.title}</h3>
                </div>
              </Link>
              <button
                type="button"
                className="bookmark-remove"
                onClick={() => handleRemove(item.id)}
                aria-label={`Hapus ${item.title} dari bookmark`}
              >
                <Icon name="close" size={14} />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default Bookmark;
