import { useEffect, useState } from 'react';
import './NextEpisodeOverlay.css';

const COUNTDOWN_SECONDS = 8;

/** Shown over the player when an episode ends; continues unless cancelled. */
const NextEpisodeOverlay = ({ onNext, onCancel }) => {
  const [left, setLeft] = useState(COUNTDOWN_SECONDS);

  useEffect(() => {
    const timer = setTimeout(() => (left > 1 ? setLeft(left - 1) : onNext()), 1000);
    return () => clearTimeout(timer);
  }, [left, onNext]);

  return (
    <div className="next-episode" role="dialog" aria-label="Episode selesai">
      <p className="next-episode__text">Episode berikutnya dalam <span className="num">{left}</span> detik</p>
      <div className="next-episode__actions">
        <button type="button" className="btn btn-primary" onClick={onNext} autoFocus>Putar sekarang</button>
        <button type="button" className="btn btn-secondary" onClick={onCancel}>Batal</button>
      </div>
    </div>
  );
};

export default NextEpisodeOverlay;
