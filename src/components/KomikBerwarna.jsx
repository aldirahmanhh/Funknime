import { comicAPI } from '../services/api';
import ComicPagedGrid from './ComicPagedGrid';

const KomikBerwarna = () => (
  <div className="main-container">
    <header className="page-header">
      <h1 className="main-title">Komik Berwarna</h1>
      <p className="subtitle">Koleksi manga, manhwa, dan manhua full color</p>
    </header>
    <ComicPagedGrid fetchPage={comicAPI.getComicBerwarna} emptyText="Belum ada komik berwarna." />
  </div>
);

export default KomikBerwarna;
