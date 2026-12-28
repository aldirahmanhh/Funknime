import Icon from './Icon';

const FLAG_BY_TYPE = { manga: 'flag-jp', manhwa: 'flag-kr', manhua: 'flag-cn' };

const ComicTypeBadge = ({ type, className = 'anime-card-badge anime-card-badge--ongoing' }) => {
  if (!type) return null;
  const flag = FLAG_BY_TYPE[type.toLowerCase()];
  return (
    <span className={`${className} comic-flag`}>
      {flag && <Icon name={flag} size={14} />}
      {type}
    </span>
  );
};

export default ComicTypeBadge;
