import { useEffect, useState } from 'react';
import { isProxied } from '../utils/embeds';
import Icon from './Icon';
import './EmbedPlayer.css';

// Without an allowlist a permission covers only the origin of `src`. Our
// proxied player runs in an opaque origin, which nothing but `*` matches.
const EMBED_ALLOW = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen';
const PROXIED_ALLOW = 'autoplay *; encrypted-media *; picture-in-picture *; fullscreen *';
// Some embed hosts take 20 seconds or hang: offer a way out by then.
const SLOW_MS = 15000;

/**
 * Third-party player page. Our proxied one reports through postMessage; its
 * document has an opaque origin, so senders are verified by window instead.
 */
const EmbedPlayer = ({ frameRef, src, title, onMessage, onTryNext }) => {
  const [loaded, setLoaded] = useState(false);
  const [slow, setSlow] = useState(false);
  const [reloads, setReloads] = useState(0);

  useEffect(() => {
    if (loaded) return undefined;
    const timer = setTimeout(() => setSlow(true), SLOW_MS);
    return () => clearTimeout(timer);
  }, [loaded, reloads]);

  useEffect(() => {
    if (!onMessage) return undefined;
    const listener = (e) => {
      if (e.source !== frameRef.current?.contentWindow) return;
      if (typeof e.data?.type === 'string' && e.data.type.startsWith('funknime:')) onMessage(e.data);
    };
    window.addEventListener('message', listener);
    return () => window.removeEventListener('message', listener);
  }, [frameRef, onMessage]);

  const reload = () => {
    setLoaded(false);
    setSlow(false);
    setReloads((n) => n + 1);
  };

  return (
    <div className="embed-player">
      <iframe
        key={reloads}
        ref={frameRef}
        src={src}
        allow={isProxied(src) ? PROXIED_ALLOW : EMBED_ALLOW}
        allowFullScreen
        referrerPolicy="no-referrer"
        title={title}
        onLoad={() => setLoaded(true)}
      />
      {loaded ? (
        <button type="button" className="icon-btn embed-player__reload" onClick={reload} aria-label="Muat ulang video" title="Muat ulang video">
          <Icon name="refresh" size={16} />
        </button>
      ) : (
        <div className="embed-player__loader" role="status">
          <div className="spinner" aria-hidden="true" />
          <p>{slow ? 'Server ini lambat merespons.' : 'Memuat video...'}</p>
          {slow && (
            <div className="embed-player__actions">
              {onTryNext && <button type="button" className="btn btn-primary" onClick={onTryNext}>Coba server lain</button>}
              <button type="button" className="btn" onClick={reload}>Muat ulang</button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default EmbedPlayer;
