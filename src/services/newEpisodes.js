import { latestNumber } from '../utils/episode.js';
import { isJunkTitle } from '../utils/historyFactory.js';
import { createAnimeLookup, getList, updateLatest } from '../utils/myList.js';
import { readJSON, writeJSON } from '../utils/storage.js';
import { animeAPI, comicAPI } from './api.js';

const INTERVAL_MS = 10 * 60 * 1000;
const CHECKED_KEY = 'mrfunk_new_episodes_checked';
const BACKGROUND = { background: true };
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
  const pages = await Promise.all([1, 2].map((page) => animeAPI.getOngoing(page, BACKGROUND)));
  updateLatest('anime', createAnimeLookup(pages.flatMap((p) => p?.data?.animeList ?? [])));
};

const checkByDetail = async (kind, loadLatest) => {
  const followed = getList(kind).filter((e) => e.status === 'watching').slice(0, MAX_DETAIL_CHECKS);
  for (const { id } of followed) {
    const latest = await loadLatest(id).catch(() => null);
    updateLatest(kind, (entry) => (entry.id === id ? latest : null));
  }
};

/** Refresh the `latest` number of listed titles, at most every ten minutes, reloads included. */
export const checkNewEpisodes = async () => {
  const now = Date.now();
  const checkedAt = readJSON(CHECKED_KEY, 0);
  if (checkedAt <= now && now - checkedAt < INTERVAL_MS) return;
  writeJSON(CHECKED_KEY, now);
  // Badges are a bonus: a dead provider only means no badge.
  await checkAnime().catch(() => {});
  await checkByDetail('donghua', async (slug) => latestDonghuaEpisode(await animeAPI.getDonghuaDetail(slug, BACKGROUND)));
  await checkByDetail('komik', async (slug) => latestChapter(await comicAPI.getComicDetail(slug, BACKGROUND)));
};
