import { Children, useEffect, useId, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import Icon from './Icon';
import './Rail.css';

/** Horizontal shelf. `size` sets the item width: 'poster', 'wide' or 'rank'. */
const Rail = ({ title, to, size = 'poster', children }) => {
  const headingId = useId();
  const track = useRef(null);
  const [edges, setEdges] = useState({ start: true, end: false });

  const measure = () => {
    const { scrollLeft, clientWidth, scrollWidth } = track.current;
    const start = scrollLeft < 8;
    const end = scrollLeft + clientWidth > scrollWidth - 8;
    setEdges((e) => (e.start === start && e.end === end ? e : { start, end }));
  };
  useEffect(() => {
    const observer = new ResizeObserver(measure);
    observer.observe(track.current);
    return () => observer.disconnect();
  }, []);

  const scroll = (direction) => track.current.scrollBy({ left: direction * track.current.clientWidth * 0.85, behavior: 'smooth' });

  return (
    <section className="rail section" aria-labelledby={headingId}>
      <div className="section-header">
        <h2 className="section-title" id={headingId}>{title}</h2>
        <div className="rail__controls">
          {to && <Link to={to} className="view-all">Lihat semua<span className="visually-hidden">: {title}</span></Link>}
          {!(edges.start && edges.end) && (
            <span className="rail__arrows">
              <button type="button" className="icon-btn" onClick={() => scroll(-1)} disabled={edges.start} aria-label="Geser ke kiri">
                <Icon name="chevron-left" />
              </button>
              <button type="button" className="icon-btn" onClick={() => scroll(1)} disabled={edges.end} aria-label="Geser ke kanan">
                <Icon name="chevron-right" />
              </button>
            </span>
          )}
        </div>
      </div>
      <ul className={`rail__track rail__track--${size}`} ref={track} onScroll={measure}>
        {Children.map(children, (child) => <li>{child}</li>)}
      </ul>
    </section>
  );
};

export const RailSkeleton = () => (
  <div className="rail section" aria-hidden="true">
    <div className="skeleton rail__title-skeleton" />
    <div className="rail__track rail__track--poster">
      {Array.from({ length: 10 }, (_, i) => <div key={i} className="skeleton rail__poster-skeleton" />)}
    </div>
  </div>
);

export default Rail;
