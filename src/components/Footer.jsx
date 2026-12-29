import { Link, useLocation } from 'react-router-dom';
import { CATALOGUE, DONATE_URL, PERSONAL } from '../navigation';
import Icon from './Icon';
import './Footer.css';

const ISSUES_URL = 'https://github.com/aldirahmanhh/Funknime/issues/new';

const reportUrl = (path) => {
  const params = new URLSearchParams({
    title: '[Bug] ',
    body: `Halaman: https://www.mrfunk.my.id${path}\n\nApa yang terjadi:\n\nLangkah untuk mengulang:\n1. `,
  });
  return `${ISSUES_URL}?${params}`;
};

const Footer = () => {
  const { pathname, search } = useLocation();
  return (
    <footer className="site-footer">
      <div className="site-footer__grid">
        <div className="site-footer__about">
          <p className="site-footer__brand">MrFunk</p>
          <p>Nonton anime dan donghua, baca komik, semuanya sub Indo dan gratis.</p>
          <div className="site-footer__actions">
            <a href={DONATE_URL} target="_blank" rel="noopener noreferrer" className="btn btn--sm">
              <Icon name="heart" size={16} /> Dukung
            </a>
            <a href={reportUrl(pathname + search)} target="_blank" rel="noopener noreferrer" className="btn btn--sm btn-ghost">
              Lapor bug
            </a>
          </div>
        </div>
        {[...CATALOGUE, { label: 'Punyamu', links: PERSONAL }].map((group) => (
          <nav key={group.label} aria-label={group.label}>
            <h2>{group.label}</h2>
            <ul>{group.links.map((link) => <li key={link.to}><Link to={link.to}>{link.label}</Link></li>)}</ul>
          </nav>
        ))}
      </div>
      <p className="site-footer__legal">
        © {new Date().getFullYear()} MrFunk. Kami tidak menyimpan file video atau gambar di server kami;
        semua konten berasal dari penyedia pihak ketiga.
      </p>
    </footer>
  );
};

export default Footer;
