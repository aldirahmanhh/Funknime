import { useEffect, useState } from 'react';
import { useImageFallback } from '../hooks/useImageFallback';
import { donghuaPosterUrl, loadDonghuaPosters } from '../utils/donghuaPosters';
import { posterPlaceholder } from '../utils/imageOptim';

/** Poster for saved donghua entries, whose stored URL may point to a dead host. */
const DonghuaPoster = ({ slug, src, title, ...imgProps }) => {
  const [posters, setPosters] = useState(null);
  useEffect(() => {
    let mounted = true;
    loadDonghuaPosters().then((map) => { if (mounted) setPosters(map); });
    return () => { mounted = false; };
  }, []);

  const image = useImageFallback(posters ? [donghuaPosterUrl(posters, slug), src].filter(Boolean) : []);
  return (
    <img
      alt={`${title} poster`}
      className="poster"
      loading="lazy"
      decoding="async"
      referrerPolicy="no-referrer"
      {...imgProps}
      src={image.failed ? posterPlaceholder(title) : image.src}
      onError={image.failed ? undefined : image.onError}
    />
  );
};

export default DonghuaPoster;
