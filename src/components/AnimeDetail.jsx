import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { usePageMeta } from '../hooks/usePageMeta';
import { useUserData } from '../hooks/useUserData';
import { animeAPI } from '../services/api';
import { findAnime, providerById, similarAnime } from '../services/details';
import { latestNumber } from '../utils/episode';
import { animeEpisodeItems, resumeItem, withHistory } from '../utils/episodeItems';
import { getHighResPoster } from '../utils/imageOptim';
import { animeListId, markSeen } from '../utils/myList';
import { scoreText, statusText } from '../utils/titles';
import { animeHistory } from '../utils/watchHistory';
import AnimeCard from './AnimeCard';
import EpisodeList from './EpisodeList';
import ErrorPage from './ErrorPage';
import Icon from './Icon';
import ListButton from './ListButton';
import Rail from './Rail';
import TitleHero, { TitleHeroSkeleton } from './TitleHero';
import './AnimeDetail.css';

// Batch payload: downloadUrl.formats[].qualities[].urls[]
const batchQualities = (data) => (data?.downloadUrl?.formats ?? [])
  .flatMap((format) => format.qualities ?? [])
  .map((q) => ({ title: q.title, size: q.size, urls: (q.urls ?? []).filter((u) => /^https?:\/\//.test(u.url)) }))
  .filter((q) => q.urls.length > 0);

/** Optional extras: the page is complete without them, so failures stay quiet. */
const useExtras = (anime, provider) => {
  const [extras, setExtras] = useState({ anime: null, similar: [], batch: [] });
  useEffect(() => {
    const ctrl = new AbortController();
    const options = { signal: ctrl.signal };
    const put = (part) => {
      if (!ctrl.signal.aborted) setExtras((e) => ({ ...(e.anime === anime ? e : { similar: [], batch: [] }), anime, ...part }));
    };
    similarAnime(anime, provider, options).then((similar) => put({ similar }), () => {});
    // Only Otakudesu publishes batches here.
    const batchId = provider === 'otakudesu' && anime.batch?.batchId;
    if (batchId) animeAPI.getBatch(batchId, options).then((res) => put({ batch: batchQualities(res?.data) }), () => {});
    return () => ctrl.abort();
  }, [anime, provider]);
  return extras.anime === anime ? extras : { similar: [], batch: [] };
};

const BatchDownloads = ({ batch }) => (
  <details className="batch">
    <summary><Icon name="download" size={18} /> Unduh semua episode</summary>
    <ul>
      {batch.map((q) => (
        <li key={q.title}>
          <span className="batch__quality">{q.title} {q.size && <small>{q.size}</small>}</span>
          <span className="batch__links">
            {q.urls.map((u) => <a key={u.url} href={u.url} target="_blank" rel="noopener noreferrer">{u.title}</a>)}
          </span>
        </li>
      ))}
    </ul>
  </details>
);

const Detail = ({ animeId, anime, provider }) => {
  const { similar, batch } = useExtras(anime, provider);
  const history = useUserData(animeHistory.getHistory);
  const items = animeEpisodeItems(anime.episodeList, provider);
  const latest = latestNumber(items.map((i) => i.number));
  const listId = animeListId(provider, animeId);
  const resume = resumeItem('anime', history, animeId);
  const first = items[0];

  usePageMeta({ title: `Nonton ${anime.title}`, description: anime.synopsis?.paragraphs?.[0], image: anime.poster });
  useEffect(() => { markSeen('anime', listId, latest); }, [listId, latest]);

  const total = anime.episodes ?? anime.episodeCount ?? items.length;
  return (
    <>
      <TitleHero
        title={anime.title}
        altTitle={anime.japanese}
        poster={anime.poster}
        art={getHighResPoster(anime.poster)}
        score={scoreText(anime.score)}
        facts={[anime.type, statusText(anime.status), total > 0 && `${total} episode`, anime.duration, anime.aired, anime.studios, `Sumber ${providerById(provider).label}`]}
        genres={(anime.genreList ?? []).map((g) => ({ title: g.title, to: g.genreId && `/genres?genre=${g.genreId}` }))}
        synopsis={anime.synopsis?.paragraphs?.join('\n\n')}
        note={items.length === 0 ? 'Belum ada episode yang bisa ditonton.' : null}
        actions={(
          <>
            {resume
              ? <Link to={resume.to} className="btn btn-primary btn--lg"><Icon name="play" /> Lanjut {resume.label}</Link>
              : first && <Link to={first.to} state={{ title: anime.title }} className="btn btn-primary btn--lg"><Icon name="play" /> Tonton Episode {first.number ?? 1}</Link>}
            <ListButton kind="anime" size="btn--lg" entry={{ id: listId, title: anime.title, poster: anime.poster, latest }} />
          </>
        )}
      />
      <div className="main-container">
        {items.length > 0 && <EpisodeList items={withHistory(items, history)} currentId={resume?.id} linkState={{ title: anime.title }} />}
        {batch.length > 0 && <BatchDownloads batch={batch} />}
        {similar.length > 0 && (
          <Rail title="Mirip dengan ini">
            {similar.map((item) => <AnimeCard key={item.animeId} anime={item} />)}
          </Rail>
        )}
      </div>
    </>
  );
};

const AnimeDetail = () => {
  const { animeId, provider } = useParams();
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState(null);
  const requestKey = `${provider}:${animeId}:${attempt}`;

  useEffect(() => {
    const ctrl = new AbortController();
    findAnime(animeId, provider, { signal: ctrl.signal }).then(
      (found) => { if (!ctrl.signal.aborted) setResult({ requestKey, found }); },
      (err) => { if (!ctrl.signal.aborted) setResult({ requestKey, error: err.message }); },
    );
    return () => ctrl.abort();
  }, [animeId, provider, requestKey]);
  const retry = useCallback(() => setAttempt((n) => n + 1), []);

  if (result?.requestKey !== requestKey) return <TitleHeroSkeleton />;
  if (result.error) return <ErrorPage title="Anime gagal dimuat" message={result.error} onRetry={retry} />;
  if (!result.found) {
    return (
      <div className="error-container main-container">
        <div className="error-icon" aria-hidden="true"><Icon name="search" size={28} /></div>
        <h1>Anime tidak ditemukan</h1>
        <p className="error-hint">Alamatnya mungkin sudah berubah. Coba cari judulnya.</p>
        <div className="error-actions">
          <Link to={`/search?q=${encodeURIComponent(animeId.replace(/-/g, ' '))}`} className="btn btn-primary">Cari judul ini</Link>
        </div>
      </div>
    );
  }
  return <Detail key={requestKey} animeId={animeId} {...result.found} />;
};

export default AnimeDetail;
