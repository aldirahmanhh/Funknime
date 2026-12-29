import { useEffect } from 'react';
import { useImageFallback } from '../hooks/useImageFallback';
import { comicImageSources, sizedCover } from '../utils/comicImage';
import { getHighResPoster, posterPlaceholder } from '../utils/imageOptim';
import DonghuaPoster from './DonghuaPoster';

const COMIC_COVER_WIDTH = 320;

// The full-size original is sharper, but not every thumbnail has one.
const animeSources = (src) => [...new Set([getHighResPoster(src), src])].filter(Boolean);

const SourcedPoster = ({ sources, title, onMissing, ...props }) => {
  const image = useImageFallback(sources);
  const { failed } = image;
  useEffect(() => { if (failed) onMissing?.(); }, [failed, onMissing]);
  return (
    <img
      {...props}
      src={failed ? posterPlaceholder(title) : image.src}
      onError={failed ? undefined : image.onError}
    />
  );
};

/**
 * Poster art for any kind of title, with the right fallbacks per source.
 * `onMissing` runs when an anime or comic has no poster that loads.
 */
const Poster = ({ kind = 'anime', slug, src, title, priority = false, onMissing }) => {
  const props = {
    className: 'poster',
    alt: '',
    width: 225,
    height: 338,
    loading: priority ? 'eager' : 'lazy',
    fetchPriority: priority ? 'high' : undefined,
    decoding: 'async',
    referrerPolicy: 'no-referrer',
  };
  if (kind === 'donghua') return <DonghuaPoster slug={slug} src={src} title={title} {...props} />;
  const sources = kind === 'komik' ? comicImageSources(sizedCover(src, COMIC_COVER_WIDTH)) : animeSources(src);
  return <SourcedPoster sources={sources} title={title} onMissing={onMissing} {...props} />;
};

export default Poster;
