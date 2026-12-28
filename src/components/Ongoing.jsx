import { useMemo } from 'react';
import { animeAPI } from '../services/api';
import { mergeAnimeLists } from '../utils/animeUtils';
import { createMergedPager } from '../utils/mergedPager';
import AnimeListPage from './AnimeListPage';

const Ongoing = () => {
  const fetchPage = useMemo(
    () => createMergedPager([animeAPI.getOngoing, animeAPI.getOngoingSamehadaku], mergeAnimeLists),
    [],
  );
  return (
    <AnimeListPage
      title="Sedang Tayang"
      subtitle="Anime yang sedang tayang dari Otakudesu &amp; Samehadaku."
      status="Ongoing"
      fetchPage={fetchPage}
    />
  );
};

export default Ongoing;
