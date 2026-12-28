import { useState } from 'react';
import { NavLink } from 'react-router-dom';
import { useUserData } from '../hooks/useUserData';
import { CATALOGUE, DONATE_URL, PERSONAL } from '../navigation';
import { countNew } from '../utils/myList';
import Dialog from './Dialog';
import Icon from './Icon';
import './BottomBar.css';

const TABS = [
  { to: '/', label: 'Beranda', icon: 'home' },
  { to: '/search', label: 'Cari', icon: 'search' },
  { to: '/schedule', label: 'Jadwal', icon: 'calendar' },
  { to: '/daftar', label: 'Daftar', icon: 'bookmark' },
];

const Menu = ({ onClose }) => (
  <Dialog label="Menu" className="menu-sheet" onClose={onClose}>
    {/* Any link closes the sheet; the click bubbles up from the anchor. */}
    <div className="menu-sheet__body" onClick={(e) => { if (e.target.closest('a')) onClose(); }}>
      <div className="menu-sheet__head">
        <h2 className="section-title">Menu</h2>
        <button type="button" className="icon-btn" onClick={onClose} aria-label="Tutup menu"><Icon name="close" /></button>
      </div>
      <ul className="menu-sheet__personal">
        {PERSONAL.map(({ to, label, icon }) => (
          <li key={to}><NavLink to={to}><Icon name={icon} size={18} /> {label}</NavLink></li>
        ))}
      </ul>
      {CATALOGUE.map((group) => (
        <section key={group.label}>
          <h3>{group.label}</h3>
          <ul className="menu-sheet__links">
            {group.links.map((link) => <li key={link.to}><NavLink end to={link.to} className="chip">{link.label}</NavLink></li>)}
          </ul>
        </section>
      ))}
      <a href={DONATE_URL} target="_blank" rel="noopener noreferrer" className="btn"><Icon name="heart" size={18} /> Dukung MrFunk</a>
    </div>
  </Dialog>
);

const BottomBar = () => {
  const [menuOpen, setMenuOpen] = useState(false);
  const newCount = useUserData(countNew);
  return (
    <>
      <nav className="bottom-bar" aria-label="Navigasi cepat">
        {TABS.map(({ to, label, icon }) => (
          <NavLink key={to} to={to} end={to === '/'}>
            <Icon name={icon} size={22} />
            {label}
            {to === '/daftar' && newCount > 0 && <span className="count-badge" aria-label={`${newCount} judul punya episode baru`}>{newCount}</span>}
          </NavLink>
        ))}
        <button type="button" onClick={() => setMenuOpen(true)} aria-haspopup="dialog">
          <Icon name="menu" size={22} />
          Menu
        </button>
      </nav>
      {menuOpen && <Menu onClose={() => setMenuOpen(false)} />}
    </>
  );
};

export default BottomBar;
