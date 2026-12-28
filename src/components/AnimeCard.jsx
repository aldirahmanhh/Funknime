import { animePath, episodeText, scoreText } from '../utils/titles';
import PosterCard from './PosterCard';

/** Card for an anime or donghua list item, whichever provider it came from. */
const AnimeCard = ({ anime, priority }) => {
  const id = anime.animeId ?? anime.slug;
  const kind = anime.provider === 'donghua' ? 'donghua' : 'anime';
  return (
    <PosterCard
      to={animePath(anime.provider, id)}
      kind={kind}
      slug={id}
      title={anime.title}
      poster={anime.poster}
      meta={episodeText({ ...anime, episodes: anime.current_episode ?? anime.episodes })}
      score={scoreText(anime.score ?? anime.rating)}
      priority={priority}
    />
  );
};

export default AnimeCard;
