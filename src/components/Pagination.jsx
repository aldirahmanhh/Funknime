import Icon from './Icon';

const Pagination = ({ page, hasMore, loading, onChange }) => (
  <nav className="pagination" aria-label="Navigasi halaman">
    <button type="button" className="btn btn-secondary" onClick={() => onChange(page - 1)} disabled={page <= 1 || loading}>
      <Icon name="chevron-left" size={16} /> Sebelumnya
    </button>
    <span className="page-info" aria-current="page">Halaman {page}</span>
    <button type="button" className="btn btn-secondary" onClick={() => onChange(page + 1)} disabled={!hasMore || loading}>
      Selanjutnya <Icon name="chevron-right" size={16} />
    </button>
  </nav>
);

export default Pagination;
