import { animeAPI } from '../services/api';
import DonghuaListPage from './DonghuaListPage';

// The API returns no page count, so a short page means the last one.
const PAGE_SIZE_HINT = 24;

const fetchPage = async (page, options) => {
  const items = (await animeAPI.getDonghuaCompleted(page, options))?.completed_donghua ?? [];
  return { items, hasMore: items.length >= PAGE_SIZE_HINT };
};

const DonghuaCompleted = () => (
  <DonghuaListPage
    title="Donghua Completed"
    subtitle="Donghua yang sudah tamat"
    status="Completed"
    fetchPage={fetchPage}
    emptyText="Tidak ada donghua untuk ditampilkan."
  />
);

export default DonghuaCompleted;
