import { Link } from 'react-router-dom';
import Icon from './Icon';
import Poster from './Poster';

/** Anatomy shared by every poster in the catalogue (DESIGN.md §5). */
const PosterCard = ({ to, kind, slug, title, poster, badge, isNew, meta, score, progress, priority, state, onPosterMissing }) => (
  <Link to={to} state={state} className="card" title={title}>
    <div className="card-image-wrapper">
      {isNew ? <span className="card-badge card-badge--new">Baru</span> : badge && <span className="card-badge">{badge}</span>}
      <Poster kind={kind} slug={slug} src={poster} title={title} priority={priority} onMissing={onPosterMissing} />
      <span className="card-overlay" aria-hidden="true">
        <span className="play-icon"><Icon name={kind === 'komik' ? 'book' : 'play'} size={22} /></span>
      </span>
      {progress > 0 && <span className="progress card-progress"><span style={{ transform: `scaleX(${progress})` }} /></span>}
    </div>
    <div className="anime-info">
      <h3>{title}</h3>
      {(meta || score) && (
        <p className="meta">
          {score && <span className="score"><Icon name="star" size={12} fill="currentColor" /> {score}</span>}
          {meta && <span>{meta}</span>}
        </p>
      )}
    </div>
  </Link>
);

export default PosterCard;
