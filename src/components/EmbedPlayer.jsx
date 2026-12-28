import { useState, useRef, useCallback, useEffect } from 'react';
import Icon from './Icon';
import './EmbedPlayer.css';

// Without an allowlist a permission covers only the origin of `src`. Our
// proxied player runs in an opaque origin, which nothing but `*` matches.
const EMBED_ALLOW = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen';
const PROXIED_ALLOW = 'autoplay *; encrypted-media *; picture-in-picture *; fullscreen *';

// slowTimeoutMs: embed hosts (e.g. vidhide) sometimes take 20s+ or hang.
// After the timeout without onLoad, show an inline escape hatch instead of
// an endless spinner.
//
// Our own proxied player reports back through postMessage. Its document is
// sandboxed (opaque origin), so senders are verified by window, not by origin.
const EmbedPlayer = ({ src, title, onLoad, onTryNext, onMessage, slowTimeoutMs = 15000 }) => {
  const [loaded, setLoaded] = useState(false);
  const [slow, setSlow] = useState(false);
  const iframeRef = useRef(null);

  useEffect(() => {
    if (!src) return undefined;
    const t = setTimeout(() => setSlow(true), slowTimeoutMs);
    return () => clearTimeout(t);
  }, [src, slowTimeoutMs]);

  useEffect(() => {
    if (!onMessage) return undefined;
    const listener = (e) => {
      if (e.source !== iframeRef.current?.contentWindow) return;
      if (typeof e.data?.type === 'string' && e.data.type.startsWith('funknime:')) onMessage(e.data);
    };
    window.addEventListener('message', listener);
    return () => window.removeEventListener('message', listener);
  }, [onMessage]);

  const handleLoad = useCallback(() => {
    setLoaded(true);
    setSlow(false);
    onLoad?.();
  }, [onLoad]);

  const toggleFullscreen = () => {
    const el = iframeRef.current;
    if (!el) return;
    if (document.fullscreenElement) {
      document.exitFullscreen?.();
    } else {
      el.requestFullscreen?.() || el.webkitRequestFullscreen?.();
    }
  };

  const reloadIframe = () => {
    setLoaded(false);
    setSlow(false);
    const el = iframeRef.current;
    if (el) el.src = src;
  };

  return (
    <div className="embed-player">
      {!loaded && (
        <div className="embed-player__loader">
          <div className="spinner" />
          <p className="embed-player__loader-text">Memuat player...</p>
          {slow && (
            <div className="embed-player__slow">
              <p className="embed-player__slow-text">Server lambat merespons.</p>
              <div className="embed-player__slow-actions">
                {onTryNext && (
                  <button type="button" className="btn btn-primary" onClick={onTryNext}>
                    <Icon name="refresh" size={14} /> Coba server lain
                  </button>
                )}
                <button type="button" className="btn btn-secondary" onClick={reloadIframe}>
                  Muat ulang
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      <iframe
        ref={iframeRef}
        src={src}
        allow={src.startsWith('/api/') ? PROXIED_ALLOW : EMBED_ALLOW}
        allowFullScreen
        referrerPolicy="no-referrer"
        title={title}
        onLoad={handleLoad}
        className="embed-player__iframe"
        style={{ opacity: loaded ? 1 : 0 }}
      />

      {loaded && (
        <div className="embed-player__controls">
          <button type="button" className="embed-player__btn" onClick={reloadIframe} title="Reload" aria-label="Reload">
            <Icon name="refresh" size={14} />
          </button>
          <button type="button" className="embed-player__btn" onClick={toggleFullscreen} title="Fullscreen" aria-label="Fullscreen">
            <Icon name="external-link" size={14} />
          </button>
        </div>
      )}
    </div>
  );
};

export default EmbedPlayer;
