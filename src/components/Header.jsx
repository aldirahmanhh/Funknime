import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { useUserData } from '../hooks/useUserData';
import { CATALOGUE, DONATE_URL } from '../navigation';
import { useAccount } from '../services/account';
import { countNew } from '../utils/myList';
import Icon from './Icon';
import './Header.css';

/** Links to the main list; the submenu opens on hover and on keyboard focus. */
const NavMenu = ({ label, to, links }) => {
  const { pathname } = useLocation();
  // After choosing an entry the pointer still rests on the menu: keep it shut
  // until the pointer leaves.
  const [dismissed, setDismissed] = useState(false);
  const dismiss = () => {
    document.activeElement?.blur();
    setDismissed(true);
  };
  const active = links.some((l) => l.to === pathname);

  return (
    <li
      className={`nav-item${dismissed ? ' nav-item--dismissed' : ''}`}
      onMouseLeave={() => setDismissed(false)}
      onBlur={() => setDismissed(false)}
      onKeyDown={(e) => { if (e.key === 'Escape') dismiss(); }}
    >
      <Link to={to} className={`nav-link${active ? ' active' : ''}`} onClick={dismiss}>
        {label} <Icon name="chevron-down" size={14} />
      </Link>
      <ul className="nav-menu" aria-label={label}>
        {links.map((link) => (
          <li key={link.to}><NavLink end to={link.to} onClick={dismiss}>{link.label}</NavLink></li>
        ))}
      </ul>
    </li>
  );
};

const Header = ({ onSearch }) => {
  const [scrolled, setScrolled] = useState(false);
  const { user } = useAccount();
  const newCount = useUserData(countNew);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <header className={`header${scrolled ? ' header--solid' : ''}`}>
      <Link to="/" className="header__brand">
        <img src="/logo-96.webp" alt="" width="36" height="36" />
        <span>MrFunk</span>
      </Link>

      <nav className="header__nav" aria-label="Navigasi utama">
        <ul>
          {CATALOGUE.map((group) => <NavMenu key={group.label} {...group} />)}
          <li><NavLink to="/schedule" className="nav-link">Jadwal</NavLink></li>
          <li>
            <NavLink to="/daftar" className="nav-link">
              Daftar Saya {newCount > 0 && <span className="count-badge" aria-label={`${newCount} judul punya episode baru`}>{newCount}</span>}
            </NavLink>
          </li>
        </ul>
      </nav>

      <div className="header__actions">
        <button type="button" className="header__search" onClick={onSearch}>
          <Icon name="search" size={18} /> <span>Cari judul</span> <kbd>Ctrl K</kbd>
        </button>
        <a href={DONATE_URL} target="_blank" rel="noopener noreferrer" className="btn btn--sm btn-ghost header__donate">
          <Icon name="heart" size={16} /> Dukung
        </a>
        <Link to="/akun" className="icon-btn" aria-label={user ? `Akun ${user.name}` : 'Akun dan data'}>
          {user?.avatar
            ? <img src={user.avatar} alt="" width="32" height="32" className="header__avatar" referrerPolicy="no-referrer" />
            : <Icon name="user" size={20} />}
        </Link>
      </div>
    </header>
  );
};

export default Header;
