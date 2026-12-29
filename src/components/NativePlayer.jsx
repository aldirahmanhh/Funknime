import { useEffect, useState } from 'react';
import { createPlayer } from '@videojs/react';
import { Video, videoFeatures, VideoSkin } from '@videojs/react/video';
import '@videojs/react/video/skin.css';

const Player = createPlayer({ features: videoFeatures });
const SAVE_EVERY_MS = 5000;
const STALL_MS = 8000;
const MAX_RETRIES = 3;

/**
 * Direct video files. Mount it with `key={src}`. Callbacks must be stable.
 * `onVideo` receives the <video> element, or null on unmount.
 */
const NativePlayer = ({ src, getStart, onVideo, onProgress, onEnded, onFail }) => {
  const [video, setVideo] = useState(null);

  // Follows the element, not the URL: the player mounts it later.
  useEffect(() => {
    if (!video) return undefined;
    onVideo(video);
    const startAt = getStart();
    let retries = 0;
    let stallTimer = null;
    let retryTimer = null;

    const save = () => onProgress(video.currentTime, video.duration);
    const reloadAt = (position) => {
      video.load();
      video.addEventListener('loadeddata', () => {
        video.currentTime = Math.max(0, position);
        video.play().catch(() => {});
      }, { once: true });
    };

    const events = {
      loadeddata: () => {
        retries = 0;
        // A finished episode starts over instead of ending again immediately.
        if (startAt > 5 && video.currentTime < 1 && !(startAt > video.duration - 10)) video.currentTime = startAt;
      },
      pause: save,
      playing: () => clearTimeout(stallTimer),
      ended: () => { save(); onEnded(); },
      error: () => {
        const position = video.currentTime;
        if (retries >= MAX_RETRIES) { onFail(); return; }
        retries += 1;
        retryTimer = setTimeout(() => reloadAt(position - 2), 1000);
      },
      stalled: () => {
        clearTimeout(stallTimer);
        stallTimer = setTimeout(() => {
          if (video.readyState < 3 && !video.paused) reloadAt(video.currentTime);
        }, STALL_MS);
      },
    };
    Object.entries(events).forEach(([name, fn]) => video.addEventListener(name, fn));
    window.addEventListener('pagehide', save);
    const saveTimer = setInterval(() => { if (!video.paused) save(); }, SAVE_EVERY_MS);

    return () => {
      save();
      onVideo(null);
      Object.entries(events).forEach(([name, fn]) => video.removeEventListener(name, fn));
      window.removeEventListener('pagehide', save);
      clearInterval(saveTimer);
      clearTimeout(stallTimer);
      clearTimeout(retryTimer);
    };
  }, [video, getStart, onVideo, onProgress, onEnded, onFail]);

  return (
    <Player.Provider>
      <VideoSkin>
        <Video ref={setVideo} src={src} playsInline autoPlay />
      </VideoSkin>
    </Player.Provider>
  );
};

export default NativePlayer;
