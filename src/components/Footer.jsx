import { Link, useLocation } from 'react-router-dom';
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
  const year = new Date().getFullYear();

  return (
    <footer className="site-footer">
      <div className="site-footer-inner">
        <div className="footer-grid">
          {/* Brand */}
          <div className="footer-brand">
            <Link to="/" className="footer-brand-link">
              <img src="/logo-96.webp" alt="" className="footer-logo" width="40" height="40" loading="lazy" />
              <span className="footer-brand-name">MrFunk</span>
            </Link>
            <p className="footer-tagline">
              Tempat nonton anime &amp; donghua sub Indo paling lengkap. Gratis, kualitas terbaik.
            </p>
          </div>

          {/* Jelajahi */}
          <nav className="footer-col" aria-label="Navigasi konten">
            <h2 className="footer-col-title">Jelajahi</h2>
            <Link to="/ongoing" className="footer-link">Anime ongoing</Link>
            <Link to="/completed" className="footer-link">Anime completed</Link>
            <Link to="/donghua-ongoing" className="footer-link">Donghua</Link>
            <Link to="/komik" className="footer-link">Komik</Link>
            <Link to="/schedule" className="footer-link">Jadwal tayang</Link>
          </nav>

          {/* Bantuan */}
          <nav className="footer-col" aria-label="Bantuan">
            <h2 className="footer-col-title">Bantuan</h2>
            <a href={reportUrl(pathname + search)} target="_blank" rel="noopener noreferrer" className="footer-link">
              Lapor bug
            </a>
            <a href="https://teer.id/anrizz" target="_blank" rel="noopener noreferrer" className="footer-link">
              Donasi
            </a>
          </nav>

          {/* DonateCard */}
          <div className="footer-donate-card">
            <div className="donate-card-header">
              <Icon name="heart" size={18} className="donate-icon" />
              <h2 className="donate-card-title">Dukung MrFunk</h2>
            </div>
            <p className="donate-card-body">
              Bantu biaya server &amp; domain lewat Trakteer.
            </p>
            <a
              href="https://teer.id/anrizz"
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-donate"
            >
              <Icon name="heart" size={15} />
              Dukung MrFunk
            </a>
          </div>
        </div>

        {/* Bottom */}
        <div className="footer-bottom">
          <p className="footer-copy">
            &copy; {year} MrFunk. All rights reserved.
          </p>
          <p className="footer-disclaimer">
            MrFunk adalah platform streaming anime gratis. Kami tidak menyimpan file video di server kami.
          </p>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
