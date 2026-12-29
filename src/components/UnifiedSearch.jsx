import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useUserData } from '../hooks/useUserData';
import { animeAPI, comicAPI } from '../services/api';
import { addUnlisted, mergeAnimeLists } from '../utils/animeUtils';
import { addSearch, clearSearches, getSearches } from '../utils/searchHistory';
import AnimeCard from './AnimeCard';
import ComicCard from './ComicCard';
import SearchForm from './SearchForm';
import SkeletonGrid from './Skeleton';

const TABS = [
  { id: 'anime', label: 'Anime' },
  { id: 'donghua', label: 'Donghua' },
  { id: 'komik', label: 'Komik' },
];

const searchEverything = async (query, options) => {
  const settled = await Promise.allSettled([
    animeAPI.search(query, 'otakudesu', options),
    animeAPI.search(query, 'samehadaku', options),
    animeAPI.search(query, 'animekompi', options),
    animeAPI.search(query, 'donghua', options),
    comicAPI.searchComics(query, options),
  ]);
  const [otaku, same, kompi, donghua, komik] = settled.map((r) => (r.status === 'fulfilled' ? r.value : null));
  const kompiList = kompi?.data.animeList ?? [];
  const donghuaList = (Array.isArray(donghua?.data) ? donghua.data : []).map((item) => ({ ...item, provider: 'donghua' }));
  return {
    results: {
      anime: addUnlisted(mergeAnimeLists(otaku?.data?.animeList, same?.data?.animeList), kompiList.filter((a) => !a.isDonghua)),
      donghua: addUnlisted(donghuaList, kompiList.filter((a) => a.isDonghua)),
      komik: komik?.items ?? [],
    },
    // "Not found" is an answer; anything else means a source is down.
    failed: settled.filter((r) => r.status === 'rejected' && r.reason?.statusCode !== 404).length,
    total: settled.length,
  };
};

const animeCard = (item) => <AnimeCard key={`${item.provider}:${item.animeId ?? item.slug}`} anime={item} />;
const renderCard = {
  anime: animeCard,
  donghua: animeCard,
  komik: (item) => <ComicCard key={item.slug} comic={item} />,
};

const Recent = ({ onPick }) => {
  const searches = useUserData(getSearches);
  if (searches.length === 0) return <div className="empty-state"><p>Cari di anime, donghua, dan komik sekaligus.</p></div>;
  return (
    <section className="section">
      <div className="section-header">
        <h2 className="section-title">Pencarian terakhir</h2>
        <button type="button" className="btn btn--sm btn-ghost" onClick={clearSearches}>Hapus</button>
      </div>
      <div className="filter-tabs">
        {searches.map((q) => <button key={q} type="button" className="filter-tab" onClick={() => onPick(q)}>{q}</button>)}
      </div>
    </section>
  );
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

  const search = (q) => {
    addSearch(q);
    setTab('all');
    setSearchParams(q ? { q } : {});
  };

  const current = answer?.query === query && answer.attempt === attempt ? answer : null;
  const count = (id) => current?.results[id].length ?? 0;
  const total = TABS.reduce((sum, t) => sum + count(t.id), 0);
  const visible = TABS.filter((t) => (tab === 'all' || tab === t.id) && count(t.id) > 0);
  const allFailed = current && current.failed === current.total;

  return (
    <div className="main-container">
      <header className="page-header">
        <h1>{query ? `Hasil untuk "${query}"` : 'Cari judul'}</h1>
      </header>
      <SearchForm key={query} query={query} onSearch={search} placeholder="Judul anime, donghua, atau komik" />

      {!query && <Recent onPick={search} />}
      {query && !current && <SkeletonGrid label="Mencari..." />}
      {current && (
        <>
          {total > 0 && (
            <div className="filter-tabs" role="group" aria-label="Filter hasil">
              {[{ id: 'all', label: 'Semua' }, ...TABS].map((t) => (
                <button key={t.id} type="button" className={`filter-tab${tab === t.id ? ' active' : ''}`} aria-pressed={tab === t.id} onClick={() => setTab(t.id)}>
                  {t.label} <span className="num">{t.id === 'all' ? total : count(t.id)}</span>
                </button>
              ))}
            </div>
          )}
          {current.failed > 0 && (
            <div className="notice" role="status">
              <span>{allFailed ? 'Pencarian gagal: sumber data tidak bisa dihubungi.' : 'Sebagian sumber data tidak merespons, jadi hasilnya mungkin belum lengkap.'}</span>
              <button type="button" className="btn btn--sm" onClick={() => setAttempt((n) => n + 1)}>Coba lagi</button>
            </div>
          )}
          {visible.map((t) => (
            <section className="section" key={t.id} aria-label={`Hasil ${t.label}`}>
              <h2 className="section-title section-header">{t.label}</h2>
              <div className="anime-grid">{current.results[t.id].map(renderCard[t.id])}</div>
            </section>
          ))}
          {visible.length === 0 && !allFailed && (
            <div className="empty-state">
              <p>{tab === 'all' ? 'Tidak ada judul yang cocok. Coba kata yang lebih pendek atau judul aslinya.' : 'Tidak ada hasil di kategori ini.'}</p>
            </div>
          )}
        </>
      )}
    </div>
  );
};

export default UnifiedSearch;
