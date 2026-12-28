import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { comicAPI } from '../services/api';
import ComicCard from './ComicCard';
import ComicPagedGrid from './ComicPagedGrid';
import Icon from './Icon';
import './Komik.css';

const SHELVES = [
  { key: 'populer', title: 'Populer', icon: 'flame', load: comicAPI.getComicPopuler },
  { key: 'top', title: 'Top Peringkat', icon: 'star', load: comicAPI.getComicTop },
  { key: 'rekomendasi', title: 'Rekomendasi', icon: 'sparkle', load: comicAPI.getComicRecommendations },
];

const Shelf = ({ title, icon, load }) => {
  const [comics, setComics] = useState([]);
  useEffect(() => {
    const ctrl = new AbortController();
    // A failed shelf stays hidden: the main list below reports the outage.
    load({ signal: ctrl.signal }).then((res) => setComics(res.items), () => {});
    return () => ctrl.abort();
  }, [load]);

  if (comics.length === 0) return null;
  return (
    <div className="home-rail">
      <div className="section-header home-rail-header">
        <h2 className="home-rail-title"><Icon name={icon} size={18} /> {title}</h2>
      </div>
      <div className="home-rail-scroll">
        {comics.slice(0, 15).map((comic) => (
          <div className="home-rail-card" key={comic.slug}><ComicCard comic={comic} /></div>
        ))}
      </div>
    </div>
  );
};

const SearchForm = ({ query, onSearch }) => {
  const [draft, setDraft] = useState(query);
  return (
    <form
      className="komik-search-form"
      role="search"
      onSubmit={(e) => { e.preventDefault(); onSearch(draft.trim()); }}
    >
      <input
        type="search"
        className="komik-search-input"
        placeholder="Cari judul komik..."
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        aria-label="Cari komik"
      />
      <button type="submit" className="btn btn-primary komik-search-btn">
        <Icon name="search" size={16} /> Cari
      </button>
    </form>
  );
};

const Komik = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const query = (searchParams.get('q') ?? '').trim();
  const searchPage = useCallback((page, options) => comicAPI.searchComics(query, { page, ...options }), [query]);

  return (
    <div className="komik-page main-container">
      <header className="page-header komik-hero">
        <div className="komik-hero-copy">
          <h1 className="main-title">Baca Komik</h1>
          <p className="subtitle">
            {query ? <>Hasil pencarian untuk &ldquo;{query}&rdquo;</> : 'Baca manga, manhwa, dan manhua favoritmu'}
          </p>
        </div>
        <SearchForm key={query} query={query} onSearch={(q) => setSearchParams(q ? { q } : {})} />
      </header>

      {query ? (
        <ComicPagedGrid fetchPage={searchPage} emptyText={`Tidak ada komik yang cocok dengan "${query}".`} />
      ) : (
        <>
          <nav className="home-category-links komik-browse" aria-label="Jelajahi komik">
            <Link to="/komik/genres" className="home-category-link"><Icon name="layers" size={14} /> Genre</Link>
            <Link to="/komik/berwarna" className="home-category-link"><Icon name="sparkle" size={14} /> Berwarna</Link>
            <Link to="/komik/type/manga" className="home-category-link">Manga</Link>
            <Link to="/komik/type/manhwa" className="home-category-link">Manhwa</Link>
            <Link to="/komik/type/manhua" className="home-category-link">Manhua</Link>
          </nav>
          <div className="komik-shelves">
            {SHELVES.map(({ key, ...shelf }) => <Shelf key={key} {...shelf} />)}
            <section aria-labelledby="komik-terbaru">
              <h2 id="komik-terbaru" className="home-rail-title komik-latest-title">Terbaru</h2>
              <ComicPagedGrid fetchPage={comicAPI.getComicTerbaru} emptyText="Belum ada komik terbaru." />
            </section>
          </div>
        </>
      )}
    </div>
  );
};

export default Komik;
