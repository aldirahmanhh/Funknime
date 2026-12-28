import { Link } from 'react-router-dom';
import Backdrop from './Backdrop';
import Icon from './Icon';
import Poster from './Poster';
import Synopsis from './Synopsis';
import './TitleHero.css';

/**
 * Top of every title page (DESIGN.md §5).
 * `facts`: strings, empty ones are skipped. `genres`: { title, to? }.
 */
const TitleHero = ({ kind, slug, title, altTitle, poster, art = poster, score, facts, genres = [], synopsis, actions, note }) => (
  <section className="title-hero">
    <Backdrop src={art} />
    <div className="title-hero__body">
      <div className="title-hero__poster card-image-wrapper">
        <Poster kind={kind} slug={slug} src={poster} title={title} priority />
      </div>
      <div className="title-hero__info">
        <h1>{title}</h1>
        {altTitle && <p className="title-hero__alt">{altTitle}</p>}
        <ul className="title-hero__facts">
          {score && <li className="score"><Icon name="star" size={14} fill="currentColor" /> {score}</li>}
          {facts.filter(Boolean).map((fact) => <li key={fact}>{fact}</li>)}
        </ul>
        <div className="title-hero__actions">{actions}</div>
        {note && <p className="title-hero__note">{note}</p>}
        <Synopsis key={title} text={synopsis} />
        {genres.length > 0 && (
          <ul className="title-hero__genres" aria-label="Genre">
            {genres.map(({ title: name, to }) => (
              <li key={name}>{to ? <Link to={to} className="chip">{name}</Link> : <span className="chip">{name}</span>}</li>
            ))}
          </ul>
        )}
      </div>
    </div>
  </section>
);

export const TitleHeroSkeleton = () => (
  <section className="title-hero" role="status">
    <span className="visually-hidden">Memuat...</span>
    <div className="title-hero__body" aria-hidden="true">
      <div className="title-hero__poster card-image-wrapper skeleton" />
      <div className="title-hero__info title-hero__info--loading">
        <div className="skeleton" /><div className="skeleton" /><div className="skeleton" /><div className="skeleton" />
      </div>
    </div>
  </section>
);

export default TitleHero;
