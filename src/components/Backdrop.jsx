import { useState } from 'react';
import './Backdrop.css';

/**
 * Poster blown up behind a title. Provider posters are about 225px wide, so
 * the blur is what makes them usable at this size.
 */
const Backdrop = ({ src }) => {
  const [failed, setFailed] = useState(null);
  return (
    <div className="backdrop" aria-hidden="true">
      {src && failed !== src && (
        <img key={src} src={src} alt="" referrerPolicy="no-referrer" onError={() => setFailed(src)} />
      )}
    </div>
  );
};

export default Backdrop;
