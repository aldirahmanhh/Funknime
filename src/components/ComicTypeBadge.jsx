import Icon from './Icon';

const FLAG_BY_TYPE = { manga: 'flag-jp', manhwa: 'flag-kr', manhua: 'flag-cn' };

const ComicTypeBadge = ({ type }) => {
  const flag = FLAG_BY_TYPE[type.toLowerCase()];
  return <>{flag && <Icon name={flag} size={14} />}{type}</>;
};

export default ComicTypeBadge;
