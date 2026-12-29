import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useUserData } from '../hooks/useUserData';
import { DONATE_URL } from '../navigation';
import { animeAPI, comicAPI } from '../services/api';
import { mergeAnimeLists } from '../utils/animeUtils';
import { buildContinueList, showKey } from '../utils/continueList';
import { todayName } from '../utils/days';
import { komikHistory } from '../utils/komikHistory';
import { recoverPoster } from '../services/posters';
import { entryPath, getList, hasNewEpisode, KINDS, parseListId } from '../utils/myList';
import { animeHistory, donghuaHistory } from '../utils/watchHistory';
import AnimeCard from './AnimeCard';
import Billboard, { BillboardSkeleton } from './Billboard';
import ComicCard from './ComicCard';
import ContinueCard from './ContinueCard';
import ErrorPage from './ErrorPage';
import Icon from './Icon';
import Poster from './Poster';
import PosterCard from './PosterCard';
import Rail, { RailSkeleton } from './Rail';
import './Home.css';

const BILLBOARD_SIZE = 6;
const TOP_SIZE = 10;
const RAIL_SIZE = 20;

const readContinue = () => buildContinueList({
  anime: animeHistory.getHistory(),
  donghua: donghuaHistory.getHistory(),
  komik: komikHistory.getHistory(),
}).slice(0, 12);
const readNew = () => KINDS.flatMap((kind) => getList(kind).filter(hasNewEpisode).map((entry) => ({ kind, entry })));

const forget = (item) => {
  if (item.kind === 'komik') {
    komikHistory.removeWhere((h) => h.komikSlug === item.slug);
    return;
  }
  const key = showKey({ animeTitle: item.title });
  (item.kind === 'donghua' ? donghuaHistory : animeHistory).removeWhere((h) => showKey(h) === key);
};

const asDonghua = (list) => (list ?? []).map((item) => ({ ...item, provider: 'donghua' }));

/**
 * The first provider paints the page, the rest fill in. Each part is null while
 * loading and an empty list when its provider is down.
 */
const useCatalogue = (attempt) => {
  const [data, setData] = useState({ anime: null, donghua: null, schedule: null, comics: null, error: null });

  useEffect(() => {
    const ctrl = new AbortController();
    const options = { signal: ctrl.signal };
    const put = (part) => { if (!ctrl.signal.aborted) setData((d) => ({ ...d, ...part })); };
    const orNull = (promise) => promise.catch(() => null);

    const loadAnime = async () => {
      let failure = null;
      const home = await animeAPI.getHome(options).catch((err) => { failure = err; return null; });
      const ongoing = home?.data?.ongoing?.animeList;
      const completed = home?.data?.completed?.animeList;
      if (home) put({ anime: { ongoing: mergeAnimeLists(ongoing), completed: mergeAnimeLists(completed) }, error: null });

      const [ongoingB, completedB] = await Promise.all([
        orNull(animeAPI.getOngoingSamehadaku(1, options)),
        orNull(animeAPI.getCompletedSamehadaku(1, options)),
      ]);
      put({
        anime: {
          ongoing: mergeAnimeLists(ongoing, ongoingB?.data?.animeList),
          completed: mergeAnimeLists(completed, completedB?.data?.animeList),
        },
        error: home || ongoingB || completedB ? null : failure.message,
      });
    };
    const loadDonghua = async () => {
      const [ongoing, completed] = await Promise.all([
        orNull(animeAPI.getDonghuaOngoing(1, options)),
        orNull(animeAPI.getDonghuaCompleted(1, options)),
      ]);
      put({ donghua: { ongoing: asDonghua(ongoing?.ongoing_donghua), completed: asDonghua(completed?.completed_donghua) } });
    };
    const loadComics = async () => {
      const [popular, latest] = await Promise.all([
        orNull(comicAPI.getComicPopuler(options)),
        orNull(comicAPI.getComicTerbaru(1, options)),
      ]);
      put({ comics: { popular: popular?.items ?? [], latest: latest?.items ?? [] } });
    };
    const loadSchedule = async () => {
      const res = await orNull(animeAPI.getSchedule(options));
      const today = (Array.isArray(res?.data) ? res.data : []).find((d) => d.day === todayName());
      put({ schedule: (today?.anime_list ?? []).map((a) => ({ ...a, provider: 'otakudesu' })) });
    };

    loadAnime();
    loadSchedule();
    loadDonghua();
    loadComics();
    return () => ctrl.abort();
  }, [attempt]);

  return data;
};

const useDonors = () => {
  const [donors, setDonors] = useState([]);
  useEffect(() => {
    const ctrl = new AbortController();
    fetch('/api/trakteer?action=supports&limit=50&page=1', { signal: ctrl.signal })
      .then((r) => r.json())
      .then((d) => {
        const list = Array.isArray(d?.result?.data) ? d.result.data : [];
        setDonors([...list].sort((a, b) => (b.amount || 0) - (a.amount || 0)).slice(0, 5));
      })
      .catch(() => {}); // the support panel stands on its own
    return () => ctrl.abort();
  }, []);
  return donors;
};

const AnimeRail = ({ title, to, items }) => {
  if (!items) return <RailSkeleton />;
  if (items.length === 0) return null;
  return (
    <Rail title={title} to={to}>
      {items.slice(0, RAIL_SIZE).map((anime) => <AnimeCard key={`${anime.provider}:${anime.animeId ?? anime.slug}`} anime={anime} />)}
    </Rail>
  );
};

const RankCard = ({ rank, comic }) => (
  <Link to={`/komik/${comic.slug}`} className="rank-card" title={comic.title} aria-label={`Peringkat ${rank}: ${comic.title}`}>
    <span className="rank-card__number" aria-hidden="true">{rank}</span>
    <span className="rank-card__poster card-image-wrapper"><Poster kind="komik" src={comic.poster} title={comic.title} /></span>
  </Link>
);

const Support = () => {
  const donors = useDonors();
  return (
    <section className="support" aria-labelledby="support-title">
      <div className="support__pitch">
        <h2 id="support-title">Dukung MrFunk</h2>
        <p>Situs ini gratis. Trakteeran kamu membayar server dan domainnya.</p>
        <a href={DONATE_URL} target="_blank" rel="noopener noreferrer" className="btn btn-primary"><Icon name="heart" size={18} /> Trakteer sekarang</a>
      </div>
      {donors.length > 0 && (
        <ol className="support__donors" aria-label="Donatur teratas">
          {donors.map((donor, i) => (
            <li key={`${donor.updated_at}-${i}`}>
              <span className="support__rank">{i + 1}</span>
              <span className="support__name">
                {donor.supporter_name || 'Anonim'}
                {donor.support_message && <small>{donor.support_message}</small>}
              </span>
              <span className="num">Rp {(donor.amount || 0).toLocaleString('id-ID')}</span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
};

const Home = () => {
  const [attempt, setAttempt] = useState(0);
  const { anime, donghua, schedule, comics, error } = useCatalogue(attempt);
  const continueItems = useUserData(readContinue);
  const newItems = useUserData(readNew);
  const retry = useCallback(() => setAttempt((n) => n + 1), []);

  // Donghua and comics can still fill the page while the anime sources are down.
  const nothing = error && !donghua?.ongoing.length && !comics?.popular.length && donghua && comics;
  if (nothing) return <ErrorPage title="Beranda gagal dimuat" message={error} onRetry={retry} />;

  const featured = (anime?.ongoing ?? []).filter((a) => a.animeId).slice(0, BILLBOARD_SIZE);
  return (
    <>
      <h1 className="visually-hidden">MrFunk: nonton anime, donghua, dan baca komik sub Indo</h1>
      {featured.length > 0 ? <Billboard items={featured} /> : !anime && <BillboardSkeleton />}

      <div className="main-container home">
        {error && (
          <div className="notice" role="status">
            <span>Daftar anime sedang tidak bisa dimuat. {error}</span>
            <button type="button" className="btn btn--sm" onClick={retry}>Coba lagi</button>
          </div>
        )}

        {continueItems.length > 0 && (
          <Rail title="Lanjutkan" to="/history" size="wide">
            {continueItems.map((item) => <ContinueCard key={`${item.kind}:${item.slug}`} item={item} onRemove={() => forget(item)} />)}
          </Rail>
        )}
        {newItems.length > 0 && (
          <Rail title="Baru di daftarmu" to="/daftar">
            {newItems.map(({ kind, entry }) => (
              <PosterCard
                key={`${kind}:${entry.id}`}
                to={entryPath(kind, entry.id)}
                kind={kind}
                slug={entry.id}
                title={entry.title}
                poster={entry.poster}
                onPosterMissing={() => recoverPoster(kind, { ...entry, ...parseListId(kind, entry.id) })}
                meta={`${kind === 'komik' ? 'Chapter' : 'Episode'} ${entry.latest}`}
                isNew
              />
            ))}
          </Rail>
        )}

        <AnimeRail title={`Tayang hari ${todayName()}`} to="/schedule" items={schedule} />
        <AnimeRail title="Anime sedang tayang" to="/ongoing" items={anime?.ongoing} />
        {comics ? comics.popular.length > 0 && (
          <Rail title="10 komik teratas" to="/komik" size="rank">
            {comics.popular.slice(0, TOP_SIZE).map((comic, i) => <RankCard key={comic.slug} rank={i + 1} comic={comic} />)}
          </Rail>
        ) : <RailSkeleton />}
        <AnimeRail title="Donghua sedang tayang" to="/donghua-ongoing" items={donghua ? donghua.ongoing : null} />
        <AnimeRail title="Anime baru tamat" to="/completed" items={anime?.completed} />
        <AnimeRail title="Donghua sudah tamat" to="/donghua-completed" items={donghua ? donghua.completed : null} />
        {comics?.latest.length > 0 && (
          <Rail title="Komik terbaru" to="/komik">
            {comics.latest.slice(0, RAIL_SIZE).map((comic) => <ComicCard key={comic.slug} comic={comic} />)}
          </Rail>
        )}

        <Link to="/acak" className="home-random">
          <Icon name="shuffle" size={28} />
          <span><strong>Bingung mau nonton apa?</strong> Biar kami yang pilihkan satu judul.</span>
          <Icon name="arrow-right" size={22} />
        </Link>
        <Support />
      </div>
    </>
  );
};

export default Home;
