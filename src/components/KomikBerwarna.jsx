import { comicAPI } from '../services/api';
import ComicPagedGrid from './ComicPagedGrid';

const KomikBerwarna = () => (
  <div className="main-container">
    <header className="page-header"><h1>Komik berwarna</h1></header>
    <ComicPagedGrid fetchPage={comicAPI.getComicBerwarna} emptyText="Belum ada komik berwarna." />
  </div>
);

export default KomikBerwarna;
