import { useEffect, useState } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { animeAPI, comicAPI } from '../services/api';
import { mergeAnimeLists, providerHintOf } from '../utils/animeUtils';
import AnimeCard from './AnimeCard';
import ComicCard from './ComicCard';
import Icon from './Icon';
import { SkeletonAnimeGrid } from './Skeleton';
import './Search.css';

const TABS = [
  { id: 'anime', label: 'Anime', icon: 'monitor' },
  { id: 'donghua', label: 'Donghua', icon: 'flame' },
  { id: 'komik', label: 'Komik', icon: 'book' },
];

const searchEverything = async (query, options) => {
  const settled = await Promise.allSettled([
    animeAPI.search(query, 'otakudesu', options),
    animeAPI.search(query, 'samehadaku', options),
    animeAPI.search(query, 'donghua', options),
    comicAPI.searchComics(query, options),
  ]);
  const [otaku, same, donghua, komik] = settled.map((r) => (r.status === 'fulfilled' ? r.value : null));
  return {
    results: {
      anime: mergeAnimeLists(otaku?.data?.animeList, same?.data?.animeList),
      donghua: Array.isArray(donghua?.data) ? donghua.data : [],
      komik: komik?.items ?? [],
    },
    // "Not found" is an answer; anything else means a source is down.
    failed: settled.filter((r) => r.status === 'rejected' && r.reason?.statusCode !== 404).length,
    total: settled.length,
  };
};

const SearchForm = ({ query, onSearch }) => {
  const [draft, setDraft] = useState(query);
  return (
    <form className="search-form" role="search" onSubmit={(e) => { e.preventDefault(); onSearch(draft.trim()); }}>
      <input
        type="search"
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        placeholder="Cari anime, donghua, atau komik..."
        aria-label="Kata kunci pencarian"
        className="search-input"
        autoFocus={!query}
      />
      <button type="submit" className="btn btn-primary">Cari</button>
    </form>
  );
};

const renderCard = {
  anime: (item) => <AnimeCard key={`${item.provider}:${item.animeId}`} anime={item} providerHint={providerHintOf(item)} />,
  donghua: (item) => <AnimeCard key={item.slug} anime={{ ...item, animeId: item.slug, provider: 'donghua' }} providerHint="Donghua" />,
  komik: (item) => <ComicCard key={item.slug} comic={item} />,
};

const UnifiedSearch = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const query = (searchParams.get('q') ?? '').trim();
  const [answer, setAnswer] = useState(null);
  const [tab, setTab] = useState('all');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!query) return undefined;
    const ctrl = new AbortController();
    searchEverything(query, { signal: ctrl.signal }).then((res) => {
      if (!ctrl.signal.aborted) setAnswer({ query, attempt, ...res });
    });
    return () => ctrl.abort();
  }, [query, attempt]);

  const current = answer?.query === query && answer.attempt === attempt ? answer : null;
  const loading = Boolean(query) && !current;
  const count = (id) => current?.results[id].length ?? 0;
  const total = TABS.reduce((sum, t) => sum + count(t.id), 0);
  const visible = TABS.filter((t) => (tab === 'all' || tab === t.id) && count(t.id) > 0);
  const allFailed = current && current.failed === current.total;

  return (
    <div className="main-container">
      <header className="page-header">
        <h1 className="main-title">Pencarian</h1>
        <p className="subtitle">Cari anime, donghua, atau komik</p>
      </header>

      <SearchForm key={query} query={query} onSearch={(q) => setSearchParams(q ? { q } : {})} />

      {loading && (
        <div role="status">
          <SkeletonAnimeGrid count={12} />
          <span className="visually-hidden">Mencari...</span>
        </div>
      )}

      {current && (
        <>
          <div className="filter-tabs" role="group" aria-label="Filter hasil">
            <button type="button" className={`filter-tab${tab === 'all' ? ' active' : ''}`} aria-pressed={tab === 'all'} onClick={() => setTab('all')}>
              Semua ({total})
            </button>
            {TABS.map((t) => (
              <button key={t.id} type="button" className={`filter-tab${tab === t.id ? ' active' : ''}`} aria-pressed={tab === t.id} onClick={() => setTab(t.id)}>
                <Icon name={t.icon} size={14} /> {t.label} ({count(t.id)})
              </button>
            ))}
          </div>

          {current.failed > 0 && (
            <div className="search-notice" role="status">
              <span>{allFailed ? 'Pencarian gagal. Sumber data tidak bisa dihubungi.' : 'Sebagian sumber data tidak merespons, hasil mungkin belum lengkap.'}</span>
              <button type="button" className="btn btn-secondary btn--sm" onClick={() => setAttempt((n) => n + 1)}>Coba lagi</button>
            </div>
          )}

          {visible.map((t) => (
            <section className="section" key={t.id} aria-label={`Hasil ${t.label}`}>
              <h2 className="section-title">{t.label} ({count(t.id)})</h2>
              <div className="anime-grid">{current.results[t.id].map(renderCard[t.id])}</div>
            </section>
          ))}

          {visible.length === 0 && !allFailed && (
            <div className="empty-state">
              <p>Tidak ada hasil untuk &ldquo;{query}&rdquo;{tab === 'all' ? '' : ' di kategori ini'}.</p>
            </div>
          )}
        </>
      )}

      {!query && (
        <div className="empty-state"><p>Masukkan judul yang ingin kamu cari.</p></div>
      )}
    </div>
  );
};

export default UnifiedSearch;
