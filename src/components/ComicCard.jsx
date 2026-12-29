import ComicTypeBadge from './ComicTypeBadge';
import PosterCard from './PosterCard';

const ComicCard = ({ comic }) => (
  <PosterCard
    to={`/komik/${comic.slug}`}
    kind="komik"
    title={comic.title}
    poster={comic.poster}
    badge={comic.type && <ComicTypeBadge type={comic.type} />}
    meta={comic.chapter}
    score={comic.rating}
  />
);

export default ComicCard;
