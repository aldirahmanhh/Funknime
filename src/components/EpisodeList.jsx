import { useId, useState } from 'react';
import { Link } from 'react-router-dom';
import Icon from './Icon';
import './EpisodeList.css';

const RANGE = 50;

/**
 * Number tiles for episodes or chapters.
 * `items`, oldest first: { id, number, title, date, to, progress?, opened? }
 * `linkState` goes along with every link.
 */
const EpisodeList = ({ items, currentId, unit = 'Episode', linkState }) => {
  const headingId = useId();
  const [descending, setDescending] = useState(items.length > RANGE);
  const [chosen, setChosen] = useState(null);

  const ranges = Math.ceil(items.length / RANGE);
  const currentIndex = items.findIndex((item) => item.id === currentId);
  const fallback = currentIndex >= 0 ? Math.floor(currentIndex / RANGE) : descending ? ranges - 1 : 0;
  const range = Math.min(chosen ?? fallback, ranges - 1);
  const slice = items.slice(range * RANGE, (range + 1) * RANGE);
  const visible = descending ? slice.reverse() : slice;

  const nameOf = (item, index) => item.number ?? index + 1;
  const rangeLabel = (r) => {
    const last = Math.min((r + 1) * RANGE, items.length) - 1;
    return `${nameOf(items[r * RANGE], r * RANGE)}–${nameOf(items[last], last)}`;
  };

  return (
    <section className="episodes section" aria-labelledby={headingId}>
      <div className="section-header episodes__head">
        <h2 className="section-title" id={headingId}>{unit} <span className="section-count">{items.length}</span></h2>
        <div className="episodes__controls">
          {ranges > 1 && (
            <select value={range} onChange={(e) => setChosen(Number(e.target.value))} aria-label={`Rentang ${unit.toLowerCase()}`}>
              {Array.from({ length: ranges }, (_, r) => <option key={r} value={r}>{rangeLabel(r)}</option>)}
            </select>
          )}
          {items.length > 1 && (
            <button type="button" className="btn btn--sm" onClick={() => setDescending((d) => !d)}>
              <Icon name={descending ? 'chevron-down' : 'chevron-up'} size={16} /> {descending ? 'Terbaru dulu' : 'Terlama dulu'}
            </button>
          )}
        </div>
      </div>
      <ol className="episodes__grid">
        {visible.map((item) => {
          const current = item.id === currentId;
          const classes = ['episode', item.number == null && 'episode--named', item.opened && 'episode--opened', current && 'episode--current'];
          return (
            <li key={item.id}>
              <Link
                to={item.to}
                state={linkState}
                className={classes.filter(Boolean).join(' ')}
                aria-current={current ? 'true' : undefined}
                aria-label={`${item.number == null ? item.title : `${unit} ${item.number}`}${item.opened ? ', sudah dibuka' : ''}`}
                title={item.title}
              >
                <span className="episode__number">{item.number ?? item.title}</span>
                {item.date && <span className="episode__date">{item.date}</span>}
                {item.progress > 0 && <span className="progress"><span style={{ transform: `scaleX(${item.progress})` }} /></span>}
              </Link>
            </li>
          );
        })}
      </ol>
    </section>
  );
};

export default EpisodeList;
