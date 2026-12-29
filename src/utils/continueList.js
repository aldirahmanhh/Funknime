import { normalizeKey } from './animeUtils.js';
import { parseEpisodeNumber } from './episode.js';
import { parseChapterNum } from './komikHistory.js';

const FINISHED = 0.92;

const ratio = (part, whole) => (part > 0 && whole > 0 ? Math.min(part / whole, 1) : 0);

export const watchPath = (episodeId, provider) =>
  `/watch/${encodeURIComponent(episodeId)}${provider ? `?provider=${provider}` : ''}`;

/** Shared card model for one history entry. Null when there is nothing left to continue. */
const videoItem = (kind, entry) => {
  const progress = ratio(entry.currentTime, entry.duration);
  const finished = progress >= FINISHED;
  if (finished && !entry.nextEpisodeId) return null;
  const number = parseEpisodeNumber(entry.episodeTitle) ?? parseEpisodeNumber(entry.episodeId);
  const label = number == null ? entry.episodeTitle || 'Episode' : `Episode ${finished ? number + 1 : number}`;
  return {
    kind,
    provider: entry.provider,
    id: entry.episodeId,
    slug: entry.animeId,
    title: entry.animeTitle || entry.episodeTitle,
    label,
    poster: entry.poster,
    progress: finished ? 0 : progress,
    to: watchPath(finished ? entry.nextEpisodeId : entry.episodeId, kind === 'donghua' ? 'donghua' : entry.provider),
    time: Math.max(entry.timestamp ?? 0, entry.lastWatched ?? 0),
  };
};

const comicItem = (entry) => {
  const progress = Math.min((entry.scrollProgress ?? 0) / 100, 1);
  const finished = progress >= 1 && Boolean(entry.nextChapterSlug);
  const chapterSlug = finished ? entry.nextChapterSlug : entry.chapterSlug;
  const number = parseChapterNum(chapterSlug);
  return {
    kind: 'komik',
    id: entry.komikSlug,
    slug: entry.komikSlug,
    title: entry.komikTitle || entry.chapterTitle,
    label: number ? `Chapter ${number}` : entry.chapterTitle || 'Chapter',
    poster: entry.poster,
    progress: finished ? 0 : progress,
    to: `/komik/read/${encodeURIComponent(chapterSlug)}`,
    time: entry.timestamp ?? 0,
  };
};

/** The same show has a different id on every provider, so its name decides. */
export const showKey = (entry) => normalizeKey({ title: entry.animeTitle || entry.animeId });

/** Newest entry per title across all three histories, most recent first. */
export const buildContinueList = ({ anime = [], donghua = [], komik = [] }) => {
  const newestPerTitle = (kind, entries) => {
    const byTitle = new Map();
    for (const entry of entries) {
      const key = showKey(entry);
      if (!byTitle.has(key)) byTitle.set(key, videoItem(kind, entry));
    }
    return [...byTitle.values()];
  };
  return [...newestPerTitle('anime', anime), ...newestPerTitle('donghua', donghua), ...komik.map(comicItem)]
    .filter(Boolean)
    .sort((a, b) => b.time - a.time);
};
