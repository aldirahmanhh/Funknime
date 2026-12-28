import { Link } from 'react-router-dom';
import ComicImage from './ComicImage';
import ComicTypeBadge from './ComicTypeBadge';
import Icon from './Icon';

const ComicCard = ({ comic }) => {
  const { slug, title, poster, chapter, type, rating } = comic;
  return (
    <Link to={`/komik/${slug}`} className="anime-card card komik-card" title={title}>
      <div className="card-image-wrapper">
        <ComicTypeBadge type={type} />
        <ComicImage src={poster} title={title} className="poster" width={200} height={300} />
        <div className="card-overlay">
          <span className="play-icon" aria-hidden="true"><Icon name="book" size={20} /></span>
        </div>
      </div>
      <div className="anime-info">
        <h3>{title}</h3>
        <div className="meta">
          {chapter && <span className="episode-count num">{chapter}</span>}
          {rating && <span className="score num"><Icon name="star" size={12} /> {rating}</span>}
        </div>
      </div>
    </Link>
  );
};

export const ComicGrid = ({ comics }) => (
  <div className="anime-grid">
    {comics.map((comic) => <ComicCard key={comic.slug} comic={comic} />)}
  </div>
);

export default ComicCard;
