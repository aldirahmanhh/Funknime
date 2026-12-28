import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useUserData } from '../hooks/useUserData';
import { findAnime } from '../services/details';
import { loadAnimeIndex } from '../services/titleIndex';
import { getHighResPoster } from '../utils/imageOptim';
import { animeListId, getList } from '../utils/myList';
import { animePath, scoreText, statusText } from '../utils/titles';
import ErrorPage from './ErrorPage';
import Icon from './Icon';
import ListButton from './ListButton';
import TitleHero, { TitleHeroSkeleton } from './TitleHero';

// The index lists titles whose page is gone, so a pick may need another draw.
const MAX_DRAWS = 4;

const readPlanned = () => getList('anime').filter((e) => e.status === 'plan').map((e) => {
  const cut = e.id.indexOf(':');
  return { provider: e.id.slice(0, cut), animeId: e.id.slice(cut + 1) };
});

const drawAnime = async (source, options) => {
  const pool = source === 'plan' ? readPlanned() : await loadAnimeIndex();
  for (let i = 0; i < MAX_DRAWS && pool.length > 0; i += 1) {
    const { animeId, provider = 'otakudesu' } = pool[Math.floor(Math.random() * pool.length)];
    const found = await findAnime(animeId, provider, options);
    if (found?.anime.poster) return { animeId, ...found };
  }
  throw new Error('Tidak ada judul yang bisa dibuka. Coba acak lagi.');
};

const RandomPick = () => {
  const planned = useUserData(readPlanned);
  const [request, setRequest] = useState({ source: 'all', draw: 0 });
  const [result, setResult] = useState(null);

  useEffect(() => {
    const ctrl = new AbortController();
    drawAnime(request.source, { signal: ctrl.signal }).then(
      (pick) => { if (!ctrl.signal.aborted) setResult({ request, pick }); },
      (err) => { if (!ctrl.signal.aborted) setResult({ request, error: err.message }); },
    );
    return () => ctrl.abort();
  }, [request]);

  const again = () => setRequest((r) => ({ ...r, draw: r.draw + 1 }));
  const current = result?.request === request ? result : null;
  const pick = current?.pick;

  return (
    <>
      {!current && <TitleHeroSkeleton />}
      {current?.error && <ErrorPage title="Belum dapat judul" message={current.error} onRetry={again} />}
      {pick && (
        <TitleHero
          title={pick.anime.title}
          poster={pick.anime.poster}
          art={getHighResPoster(pick.anime.poster)}
          score={scoreText(pick.anime.score)}
          facts={[pick.anime.type, statusText(pick.anime.status), pick.anime.episodes && `${pick.anime.episodes} episode`, pick.anime.aired]}
          genres={(pick.anime.genreList ?? []).map((g) => ({ title: g.title, to: g.genreId && `/genres?genre=${g.genreId}` }))}
          synopsis={pick.anime.synopsis?.paragraphs?.join('\n\n')}
          actions={(
            <>
              <Link to={animePath(pick.provider, pick.animeId)} className="btn btn-primary btn--lg"><Icon name="play" /> Buka judul ini</Link>
              <button type="button" className="btn btn--lg" onClick={again}><Icon name="shuffle" /> Acak lagi</button>
              <ListButton kind="anime" size="btn--lg" entry={{ id: animeListId(pick.provider, pick.animeId), title: pick.anime.title, poster: pick.anime.poster }} />
            </>
          )}
        />
      )}
      {planned.length > 1 && (
        <div className="main-container">
          <div className="filter-tabs" role="group" aria-label="Acak dari">
            {[['all', 'Semua anime'], ['plan', 'Rencana tontonku']].map(([source, label]) => (
              <button key={source} type="button" className={`filter-tab${request.source === source ? ' active' : ''}`} aria-pressed={request.source === source} onClick={() => setRequest({ source, draw: 0 })}>
                {label}
              </button>
            ))}
          </div>
        </div>
      )}
    </>
  );
};

export default RandomPick;
