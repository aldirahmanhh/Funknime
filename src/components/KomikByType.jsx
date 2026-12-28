import { useCallback } from 'react';
import { useParams, Link } from 'react-router-dom';
import { comicAPI } from '../services/api';
import ComicPagedGrid from './ComicPagedGrid';
import NotFound from './NotFound';

const TYPE_LABEL = { manga: 'Manga (Jepang)', manhwa: 'Manhwa (Korea)', manhua: 'Manhua (China)' };

const KomikByType = () => {
  const { type } = useParams();
  const label = TYPE_LABEL[type];
  const fetchPage = useCallback((page, options) => comicAPI.getComicByType(type, page, options), [type]);

  if (!label) return <NotFound />;

  return (
    <div className="main-container">
      <header className="page-header">
        <h1 className="main-title">{label}</h1>
        <p className="subtitle">Daftar {type} dengan chapter terbaru</p>
      </header>
      <nav className="filter-tabs" aria-label="Filter tipe">
        {Object.entries(TYPE_LABEL).map(([t, text]) => (
          <Link
            key={t}
            to={`/komik/type/${t}`}
            className={`filter-tab${t === type ? ' active' : ''}`}
            aria-current={t === type ? 'page' : undefined}
          >
            {text}
          </Link>
        ))}
      </nav>
      <ComicPagedGrid fetchPage={fetchPage} emptyText={`Tidak ada ${type} untuk ditampilkan.`} />
    </div>
  );
};

export default KomikByType;
