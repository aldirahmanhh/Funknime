import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CATALOGUE } from '../navigation';
import { comicAPI } from '../services/api';
import ComicCard from './ComicCard';
import ComicPagedGrid from './ComicPagedGrid';
import Rail from './Rail';
import SearchForm from './SearchForm';

const SHELVES = [
  { title: 'Populer', load: comicAPI.getComicPopuler },
  { title: 'Peringkat teratas', load: comicAPI.getComicTop },
  { title: 'Rekomendasi', load: comicAPI.getComicRecommendations },
];
const BROWSE = CATALOGUE.find((g) => g.label === 'Komik').links.filter((l) => l.to !== '/komik');

const Shelf = ({ title, load }) => {
  const [comics, setComics] = useState([]);
  useEffect(() => {
    const ctrl = new AbortController();
    // A failed shelf stays hidden: the main list below reports the outage.
    load({ signal: ctrl.signal }).then((res) => setComics(res.items), () => {});
    return () => ctrl.abort();
  }, [load]);

  if (comics.length === 0) return null;
  return <Rail title={title}>{comics.slice(0, 20).map((c) => <ComicCard key={c.slug} comic={c} />)}</Rail>;
};

const Komik = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const query = (searchParams.get('q') ?? '').trim();
  const searchPage = useCallback((page, options) => comicAPI.searchComics(query, { page, ...options }), [query]);

  return (
    <div className="main-container">
      <header className="page-header"><h1>{query ? `Komik "${query}"` : 'Komik'}</h1></header>
      <SearchForm key={query} query={query} onSearch={(q) => setSearchParams(q ? { q } : {})} placeholder="Judul komik" />
      {query ? (
        <ComicPagedGrid fetchPage={searchPage} emptyText={`Tidak ada komik yang cocok dengan "${query}".`} />
      ) : (
        <>
          <nav className="filter-tabs" aria-label="Jelajahi komik">
            {BROWSE.map((l) => <Link key={l.to} to={l.to} className="filter-tab">{l.label}</Link>)}
          </nav>
          {SHELVES.map((shelf) => <Shelf key={shelf.title} {...shelf} />)}
          <section aria-labelledby="komik-terbaru">
            <h2 id="komik-terbaru" className="section-title section-header">Terbaru</h2>
            <ComicPagedGrid fetchPage={comicAPI.getComicTerbaru} emptyText="Belum ada komik terbaru." />
          </section>
        </>
      )}
    </div>
  );
};

export default Komik;
