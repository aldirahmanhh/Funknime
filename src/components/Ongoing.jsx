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
  return <AnimeListPage title="Anime sedang tayang" fetchPage={fetchPage} />;
};

export default Ongoing;
