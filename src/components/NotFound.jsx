import { Link } from 'react-router-dom';
import { usePageMeta } from '../hooks/usePageMeta';
import Icon from './Icon';

const NotFound = () => {
  usePageMeta({ title: 'Halaman tidak ditemukan', noindex: true });
  return (
    <div className="error-container main-container">
      <div className="error-icon" aria-hidden="true"><Icon name="search" size={28} /></div>
      <h1>Halaman tidak ditemukan</h1>
      <p className="error-hint">Alamatnya mungkin salah atau halamannya sudah dipindah.</p>
      <div className="error-actions">
        <Link to="/" className="btn btn-primary"><Icon name="home" size={16} /> Ke beranda</Link>
        <Link to="/search" className="btn btn-secondary"><Icon name="search" size={16} /> Cari judul</Link>
      </div>
    </div>
  );
};

export default NotFound;
