import Icon from './Icon';

const FLAG_BY_COUNTRY = { JP: 'flag-jp', KR: 'flag-kr', CN: 'flag-cn' };
const FLAG_BY_TYPE = { manga: 'flag-jp', manhwa: 'flag-kr', manhua: 'flag-cn' };

const ComicTypeBadge = ({ type, country, className = 'anime-card-badge anime-card-badge--ongoing' }) => {
  if (!type) return null;
  const flag = FLAG_BY_COUNTRY[String(country || '').toUpperCase()]
    ?? FLAG_BY_TYPE[String(type).toLowerCase()] ?? null;
  return (
    <span className={`${className} comic-flag`}>
      {flag && <Icon name={flag} size={14} />}
      {type}
    </span>
  );
};

export default ComicTypeBadge;
