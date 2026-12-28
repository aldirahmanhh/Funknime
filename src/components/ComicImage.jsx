import { useImageFallback } from '../hooks/useImageFallback';
import { comicImageSources, sizedCover } from '../utils/comicImage';
import { posterPlaceholder } from '../utils/imageOptim';

/** Comic cover: direct CDN → proxy → inline placeholder. */
const ComicImage = ({ src, title, coverWidth = 320, ...imgProps }) => {
  const image = useImageFallback(comicImageSources(sizedCover(src, coverWidth)));
  return (
    <img
      alt={`${title} poster`}
      loading="lazy"
      decoding="async"
      referrerPolicy="no-referrer"
      {...imgProps}
      src={image.failed ? posterPlaceholder(title) : image.src}
      onError={image.failed ? undefined : image.onError}
    />
  );
};

export default ComicImage;
