import { Link, useSearchParams } from 'react-router-dom';
import { useUserData } from '../hooks/useUserData';
import { recoverPoster } from '../services/posters';
import { entryPath, getList, hasNewEpisode, KINDS, parseListId, STATUSES, statusLabel } from '../utils/myList';
import Icon from './Icon';
import ListButton from './ListButton';
import PosterCard from './PosterCard';
import './MyList.css';

const KIND_LABEL = { anime: 'Anime', donghua: 'Donghua', komik: 'Komik' };

const readAll = () => KINDS
  .flatMap((kind) => getList(kind).map((entry) => ({ kind, entry })))
  // New episodes first, then whatever changed last.
  .sort((a, b) => hasNewEpisode(b.entry) - hasNewEpisode(a.entry)
    || (b.entry.updatedAt ?? b.entry.savedAt ?? 0) - (a.entry.updatedAt ?? a.entry.savedAt ?? 0));

const MyList = () => {
  const all = useUserData(readAll);
  const [searchParams, setSearchParams] = useSearchParams();
  const status = searchParams.get('status');
  const kind = searchParams.get('jenis');

  const setFilter = (name, value) => {
    const next = new URLSearchParams(searchParams);
    if (value) next.set(name, value);
    else next.delete(name);
    setSearchParams(next, { replace: true });
  };
  const count = (s) => all.filter((i) => (!kind || i.kind === kind) && (!s || i.entry.status === s)).length;
  const items = all.filter((i) => (!kind || i.kind === kind) && (!status || i.entry.status === status));

  if (all.length === 0) {
    return (
      <div className="error-container main-container">
        <div className="empty-state-icon" aria-hidden="true"><Icon name="bookmark" size={28} /></div>
        <h1>Daftarmu masih kosong</h1>
        <p className="error-hint">Buka judul apa saja lalu pilih &ldquo;Daftar Saya&rdquo;. Kami tandai kalau ada episode barunya.</p>
        <div className="error-actions">
          <Link to="/ongoing" className="btn btn-primary">Lihat anime yang tayang</Link>
          <Link to="/acak" className="btn">Pilihkan untukku</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="main-container">
      <header className="page-header"><h1>Daftar Saya</h1></header>
      <div className="my-list__filters">
        <div className="filter-tabs" role="group" aria-label="Status">
          {[null, ...STATUSES].map((s) => (
            <button key={s ?? 'all'} type="button" className={`filter-tab${status === s ? ' active' : ''}`} aria-pressed={status === s} onClick={() => setFilter('status', s)}>
              {s ? statusLabel(s) : 'Semua'} <span className="num">{count(s)}</span>
            </button>
          ))}
        </div>
        <select value={kind ?? ''} onChange={(e) => setFilter('jenis', e.target.value)} aria-label="Jenis">
          <option value="">Semua jenis</option>
          {KINDS.map((k) => <option key={k} value={k}>{KIND_LABEL[k]}</option>)}
        </select>
      </div>
      {items.length > 0 ? (
        <div className="anime-grid">
          {items.map(({ kind: k, entry }) => (
            <div key={`${k}:${entry.id}`} className="my-list__item">
              <PosterCard
                to={entryPath(k, entry.id)}
                kind={k}
                slug={entry.id}
                title={entry.title}
                poster={entry.poster}
                onPosterMissing={() => recoverPoster(k, { ...entry, ...parseListId(k, entry.id) })}
                isNew={hasNewEpisode(entry)}
                meta={[KIND_LABEL[k], entry.latest && `${k === 'komik' ? 'Ch' : 'Ep'} ${entry.latest}`].filter(Boolean).join(' · ')}
              />
              <ListButton kind={k} entry={entry} size="btn--sm" />
            </div>
          ))}
        </div>
      ) : (
        <div className="empty-state">
          <p>Tidak ada judul dengan filter ini.</p>
          <button type="button" className="btn" onClick={() => setSearchParams({}, { replace: true })}>Tampilkan semua</button>
        </div>
      )}
    </div>
  );
};

export default MyList;
