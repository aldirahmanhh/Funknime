import { Link } from 'react-router-dom';
import { recoverPoster } from '../services/posters';
import Icon from './Icon';
import Poster from './Poster';
import './ContinueCard.css';

const KIND_LABEL = { anime: 'Anime', donghua: 'Donghua', komik: 'Komik' };

/** One started title. `item` comes from buildContinueList. */
const ContinueCard = ({ item, onRemove }) => (
  <div className="continue-card">
    <Link to={item.to} state={item.kind === 'komik' ? { komikSlug: item.slug } : undefined} className="continue-card__link">
      <span className="continue-card__poster">
        <Poster kind={item.kind} slug={item.slug} src={item.poster} title={item.title} onMissing={() => recoverPoster(item.kind, item.id)} />
      </span>
      <span className="continue-card__text">
        <span className="continue-card__kind">{KIND_LABEL[item.kind]}</span>
        <span className="continue-card__title">{item.title}</span>
        <span className="continue-card__label"><Icon name={item.kind === 'komik' ? 'book' : 'play'} size={14} /> {item.label}</span>
      </span>
      {item.progress > 0 && <span className="progress"><span style={{ transform: `scaleX(${item.progress})` }} /></span>}
    </Link>
    <button type="button" className="icon-btn continue-card__remove" onClick={onRemove} aria-label={`Hapus ${item.title} dari lanjut tonton`}>
      <Icon name="close" size={16} />
    </button>
  </div>
);

export default ContinueCard;
