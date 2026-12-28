import { useCallback } from 'react';
import { useParams, Link } from 'react-router-dom';
import { animeAPI } from '../services/api';
import { usePageMeta } from '../hooks/usePageMeta';
import DonghuaListPage from './DonghuaListPage';

const PAGE_SIZE_HINT = 10;

const DonghuaGenreFilter = () => {
  const { slug } = useParams();
  const name = slug.replace(/-/g, ' ').replace(/\b\w/g, (l) => l.toUpperCase());
  usePageMeta({ title: `Donghua ${name} Sub Indo`, description: `Daftar donghua ${name} subtitle Indonesia di MrFunk.` });

  const fetchPage = useCallback(async (page, options) => {
    const items = (await animeAPI.getDonghuaByGenre(slug, page, options))?.data ?? [];
    return { items, hasMore: items.length >= PAGE_SIZE_HINT };
  }, [slug]);

  return (
    <DonghuaListPage
      title={name}
      subtitle="Donghua berdasarkan genre"
      fetchPage={fetchPage}
      emptyText="Tidak ada donghua di genre ini."
    >
      <nav className="breadcrumb" aria-label="Breadcrumb">
        <Link to="/donghua-genres">Semua genre donghua</Link>
        <span className="breadcrumb-sep" aria-hidden="true">/</span>
        <span className="breadcrumb-current" aria-current="page">{name}</span>
      </nav>
    </DonghuaListPage>
  );
};

export default DonghuaGenreFilter;
