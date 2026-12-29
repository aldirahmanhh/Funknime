import { showKey } from '../utils/continueList.js';
import { stripEpisodeSuffix } from '../utils/episode.js';
import { komikHistory } from '../utils/komikHistory.js';
import { animeHistory } from '../utils/watchHistory.js';
import { comicAPI } from './api.js';
import { ANIME_PROVIDERS, providerById } from './details.js';
import { searchTitles, titleMatchScore } from './episodes.js';

/**
 * Finds a new poster for history entries whose own is missing or dead:
 * providers move to new domains, and an episode can be saved while the detail
 * request fails. Donghua is absent because its only image host blocks us.
 */

// Old histories can hold many such titles. Spacing them out leaves the request
// limit to the pages the visitor opens meanwhile.
const PAUSE_MS = 2000;
const MIN_SCORE = 0.6;

const bestPoster = (items, title, broken) => items
  .map(({ poster, title: found }) => ({
    poster,
    score: titleMatchScore(title, stripEpisodeSuffix(String(found ?? '').replace(/\[.*?\]/g, ''))),
  }))
  .filter((m) => m.poster && m.poster !== broken && m.score >= MIN_SCORE)
  .sort((a, b) => b.score - a.score)[0]?.poster;

/** First usable answer. A source that fails is skipped like one without a poster. */
const firstPoster = async (sources) => {
  for (const load of sources) {
    const poster = await load().catch(() => null);
    if (poster) return poster;
  }
  return null;
};

const unlessBroken = (poster, broken) => (poster === broken ? null : poster);

const KINDS = {
  anime: {
    store: animeHistory,
    titleKey: showKey,
    find: (entry, broken) => {
      const title = stripEpisodeSuffix(entry.animeTitle || entry.episodeTitle);
      const own = providerById(entry.provider) ?? ANIME_PROVIDERS[0];
      return firstPoster([
        async () => unlessBroken((await own.fetchDetail(entry.animeId)).data?.poster, broken),
        ...ANIME_PROVIDERS.map(({ id }) => async () => bestPoster(await searchTitles(title, id), title, broken)),
      ]);
    },
  },
  komik: {
    store: komikHistory,
    titleKey: (entry) => entry.komikSlug,
    find: (entry, broken) => firstPoster([
      async () => unlessBroken((await comicAPI.getComicDetail(entry.komikSlug)).cover, broken),
      async () => bestPoster((await comicAPI.searchComics(entry.komikTitle)).items, entry.komikTitle, broken),
    ]),
  },
};

const tried = new Set();
let queue = Promise.resolve();

/** Replace the poster of history entry `id` and of its other episodes. Each poster is tried once per visit. */
export const recoverPoster = async (kind, id) => {
  const { store, titleKey, find } = KINDS[kind] ?? {};
  const entry = store?.find(id);
  if (!entry) return;
  const title = titleKey(entry);
  const broken = entry.poster || '';
  const mark = (poster) => `${kind}:${title}:${poster}`;
  if (tried.has(mark(broken))) return;
  tried.add(mark(broken));

  const save = (poster) => store.replacePoster((h) => titleKey(h) === title && (h.poster || '') === broken, poster);
  const sibling = store.getHistory().find((h) => titleKey(h) === title && h.poster && !tried.has(mark(h.poster)));
  if (sibling) {
    save(sibling.poster);
    return;
  }
  const search = queue.then(() => find(entry, broken));
  queue = search.then(() => new Promise((resolve) => { setTimeout(resolve, PAUSE_MS); }));
  const poster = await search;
  if (poster) save(poster);
};
