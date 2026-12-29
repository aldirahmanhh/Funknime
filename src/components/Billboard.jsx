import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { providerById } from '../services/details';
import { getHighResPoster } from '../utils/imageOptim';
import { animeListId } from '../utils/myList';
import { animePath, episodeText, scoreText } from '../utils/titles';
import Backdrop from './Backdrop';
import Icon from './Icon';
import ListButton from './ListButton';
import Poster from './Poster';
import './Billboard.css';

const prefersStill = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Synopsis and genres are only on the detail endpoint: load the shown slide. */
const useDetail = ({ provider, animeId }) => {
  const [result, setResult] = useState(null);
  useEffect(() => {
    const ctrl = new AbortController();
    providerById(provider).fetchDetail(animeId, { signal: ctrl.signal }).then(
      (res) => setResult({ animeId, detail: res?.data }),
      () => {}, // the slide works without it
    );
    return () => ctrl.abort();
  }, [provider, animeId]);
  return result?.animeId === animeId ? result.detail : null;
};

const Slide = ({ item }) => {
  const detail = useDetail(item);
  const path = animePath(item.provider, item.animeId);
  const poster = getHighResPoster(item.poster);
  return (
    <div className="billboard__slide">
      <Backdrop src={poster} />
      <div className="billboard__body">
        <div className="billboard__info">
          <h2><Link to={path}>{item.title}</Link></h2>
          <ul className="billboard__facts">
            {scoreText(detail?.score) && <li className="score"><Icon name="star" size={14} fill="currentColor" /> {scoreText(detail.score)}</li>}
            {episodeText(item) && <li>{episodeText(item)}</li>}
            {detail?.genreList?.length > 0 && <li>{detail.genreList.slice(0, 3).map((g) => g.title).join(', ')}</li>}
          </ul>
          <p className="billboard__synopsis">{detail?.synopsis?.paragraphs?.[0]}</p>
          <div className="billboard__actions">
            <Link to={path} className="btn btn-primary btn--lg"><Icon name="play" /> Tonton</Link>
            <ListButton
              kind="anime"
              size="btn--lg"
              entry={{ id: animeListId(item.provider, item.animeId), title: item.title, poster: item.poster, latest: item.episodes }}
            />
          </div>
        </div>
        <Link to={path} className="billboard__poster card-image-wrapper" tabIndex={-1} aria-hidden="true">
          <Poster src={item.poster} title={item.title} priority />
        </Link>
      </div>
    </div>
  );
};

const Billboard = ({ items }) => {
  const [index, setIndex] = useState(0);
  const [stopped, setStopped] = useState(prefersStill);
  const [engaged, setEngaged] = useState(false);
  const active = Math.min(index, items.length - 1);
  const item = items[active];

  return (
    <section
      className={`billboard${stopped || engaged ? ' billboard--paused' : ''}`}
      aria-label="Sorotan"
      aria-roledescription="carousel"
      onMouseEnter={() => setEngaged(true)}
      onMouseLeave={() => setEngaged(false)}
      onFocus={() => setEngaged(true)}
      onBlur={() => setEngaged(false)}
    >
      <Slide key={item.animeId} item={item} />
      {items.length > 1 && (
        <div className="billboard__nav">
          <button type="button" className="icon-btn" onClick={() => setStopped((s) => !s)} aria-label={stopped ? 'Putar sorotan otomatis' : 'Jeda sorotan otomatis'}>
            <Icon name={stopped ? 'play' : 'pause'} size={16} />
          </button>
          {items.map((it, i) => (
            <button key={it.animeId} type="button" className="billboard__tick" onClick={() => setIndex(i)} aria-label={it.title} aria-current={i === active}>
              {/* The fill is the timer: when it completes, the next title comes. */}
              <span className="billboard__track">
                {i === active && <span className="billboard__fill" onAnimationEnd={() => setIndex((active + 1) % items.length)} />}
              </span>
            </button>
          ))}
        </div>
      )}
    </section>
  );
};

export const BillboardSkeleton = () => <div className="billboard billboard--loading" aria-hidden="true" />;

export default Billboard;
