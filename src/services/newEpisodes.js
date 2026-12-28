import { latestNumber } from '../utils/episode.js';
import { isJunkTitle } from '../utils/historyFactory.js';
import { createAnimeLookup, getList, updateLatest } from '../utils/myList.js';
import { animeAPI, comicAPI } from './api.js';

const INTERVAL_MS = 10 * 60 * 1000;
// Donghua and comic lists carry no usable episode number, so followed titles
// are checked one by one. Capped to stay well inside the request limit.
const MAX_DETAIL_CHECKS = 6;

export const donghuaEpisodes = (detail) =>
  (detail?.episodes_list ?? []).filter((ep) => ep?.slug && !isJunkTitle(ep.episode));
export const latestDonghuaEpisode = (detail) =>
  latestNumber(donghuaEpisodes(detail).map((ep) => ep.episode_number));
export const latestChapter = (detail) =>
  latestNumber(detail.chapters.map((ch) => ch.number?.replace('-', '.')));

const checkAnime = async () => {
  if (!getList('anime').some((e) => e.status !== 'done')) return;
  const pages = await Promise.all([1, 2].map((page) => animeAPI.getOngoing(page)));
  updateLatest('anime', createAnimeLookup(pages.flatMap((p) => p?.data?.animeList ?? [])));
};

const checkByDetail = async (kind, loadLatest) => {
  const followed = getList(kind).filter((e) => e.status === 'watching').slice(0, MAX_DETAIL_CHECKS);
  for (const { id } of followed) {
    const latest = await loadLatest(id).catch(() => null);
    updateLatest(kind, (entry) => (entry.id === id ? latest : null));
  }
};

let checkedAt = 0;

/** Refresh the `latest` number of listed titles, at most every ten minutes. */
export const checkNewEpisodes = async () => {
  if (Date.now() - checkedAt < INTERVAL_MS) return;
  checkedAt = Date.now();
  // Badges are a bonus: a dead provider only means no badge.
  await checkAnime().catch(() => {});
  await checkByDetail('donghua', async (slug) => latestDonghuaEpisode(await animeAPI.getDonghuaDetail(slug)));
  await checkByDetail('komik', async (slug) => latestChapter(await comicAPI.getComicDetail(slug)));
};
