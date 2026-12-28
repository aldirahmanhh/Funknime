import { donghuaEpisodes } from '../services/newEpisodes.js';
import { buildContinueList, watchPath } from './continueList.js';
import { episodeNumberOf, parseEpisodeNumber } from './episode.js';

/** Rows for <EpisodeList>, oldest first. */
export const animeEpisodeItems = (episodeList, provider) => (episodeList ?? [])
  .filter((ep) => ep.episodeId)
  .map((ep) => ({
    id: ep.episodeId,
    number: episodeNumberOf(ep),
    title: String(ep.title ?? 'Episode'),
    date: ep.date,
    to: watchPath(ep.episodeId, provider),
  }))
  .sort((a, b) => (a.number ?? Infinity) - (b.number ?? Infinity));

/** "01" -> "1", chapter slugs' "12-5" -> "12.5" and "179-end" -> "179 END". */
export const numberLabel = (value) => (value == null ? null : String(value)
  .replace(/^0+(?=\d)/, '')
  .replace(/-(?=\d)/, '.')
  .replace(/[-.\s]*end$/i, ' END'));

/** The provider lists donghua newest first. `source` holds `episodes_list`. */
export const donghuaEpisodeItems = (source) => donghuaEpisodes(source)
  .map((ep) => ({
    id: ep.slug,
    number: numberLabel(ep.episode_number ?? parseEpisodeNumber(ep.episode)),
    title: ep.episode,
    date: ep.release_date,
    to: watchPath(ep.slug, 'donghua'),
  }))
  .reverse();

/** Mark what this browser has opened, with playback progress where known. */
export const withHistory = (items, history) => {
  const byId = new Map(history.map((h) => [h.episodeId, h]));
  return items.map((item) => {
    const seen = byId.get(item.id);
    if (!seen) return item;
    return { ...item, opened: true, progress: seen.duration > 0 ? Math.min(seen.currentTime / seen.duration, 1) : 0 };
  });
};

/** Where to resume one title; undefined when it was never started. */
export const resumeItem = (kind, history, id) =>
  buildContinueList({ [kind]: history.filter((h) => h.animeId === id) })[0];
