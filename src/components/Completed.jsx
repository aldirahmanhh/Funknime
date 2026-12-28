import { useMemo } from 'react';
import { animeAPI } from '../services/api';
import { mergeAnimeLists } from '../utils/animeUtils';
import { createMergedPager } from '../utils/mergedPager';
import AnimeListPage from './AnimeListPage';

const Completed = () => {
  const fetchPage = useMemo(
    () => createMergedPager([animeAPI.getCompleted, animeAPI.getCompletedSamehadaku], mergeAnimeLists),
    [],
  );
  return (
    <AnimeListPage
      title="Anime Selesai"
      subtitle="Anime yang sudah tamat dari Otakudesu &amp; Samehadaku."
      status="Completed"
      fetchPage={fetchPage}
    />
  );
};

export default Completed;
