import { getHighResPoster, posterPlaceholder, showPlaceholder } from '../utils/imageOptim';
import ComicImage from './ComicImage';
import DonghuaPoster from './DonghuaPoster';

/** Poster art for any kind of title, with the right fallbacks per source. */
const Poster = ({ kind = 'anime', slug, src, title, priority = false }) => {
  const props = {
    className: 'poster',
    alt: '',
    width: 225,
    height: 338,
    loading: priority ? 'eager' : 'lazy',
  };
  if (kind === 'komik') return <ComicImage src={src} title={title} {...props} />;
  if (kind === 'donghua') return <DonghuaPoster slug={slug} src={src} title={title} {...props} />;
  return (
    <img
      {...props}
      src={getHighResPoster(src) || posterPlaceholder(title)}
      fetchPriority={priority ? 'high' : undefined}
      decoding="async"
      referrerPolicy="no-referrer"
      onError={showPlaceholder(title)}
    />
  );
};

export default Poster;
