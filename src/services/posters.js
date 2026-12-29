import { normalizeKey } from '../utils/animeUtils.js';
import { stripEpisodeSuffix } from '../utils/episode.js';
import { komikHistory } from '../utils/komikHistory.js';
import { getList, replaceListPoster } from '../utils/myList.js';
import { animeHistory } from '../utils/watchHistory.js';
import { comicAPI } from './api.js';
import { ANIME_PROVIDERS, providerById } from './details.js';
import { searchTitles, titleMatchScore } from './episodes.js';

/**
 * Finds a new poster for saved titles whose own is missing or dead: providers
 * move to new domains, and an episode can be saved while the detail request
 * fails. Donghua is absent: its posters come from src/data/donghuaPosters.json.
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

/**
 * `stores` are the places a title can be saved in, `keyOf` tells which title a
 * saved entry belongs to. The same anime has another id on every provider, so
 * there the name decides.
 */
const KINDS = {
  anime: {
    key: ({ title }) => normalizeKey({ title }),
    stores: [
      { read: animeHistory.getHistory, replace: animeHistory.replacePoster, keyOf: (h) => normalizeKey({ title: h.animeTitle || h.episodeTitle }) },
      { read: () => getList('anime'), replace: (...args) => replaceListPoster('anime', ...args), keyOf: normalizeKey },
    ],
    find: ({ slug, provider, title: saved }, broken) => {
      const title = stripEpisodeSuffix(saved);
      const own = providerById(provider) ?? ANIME_PROVIDERS[0];
      return firstPoster([
        async () => unlessBroken((await own.fetchDetail(slug)).data?.poster, broken),
        ...ANIME_PROVIDERS.map(({ id }) => async () => bestPoster(await searchTitles(title, id), title, broken)),
      ]);
    },
  },
  komik: {
    key: ({ slug }) => slug,
    stores: [
      { read: komikHistory.getHistory, replace: komikHistory.replacePoster, keyOf: (h) => h.komikSlug },
      { read: () => getList('komik'), replace: (...args) => replaceListPoster('komik', ...args), keyOf: (e) => e.id },
    ],
    find: ({ slug, title }, broken) => firstPoster([
      async () => unlessBroken((await comicAPI.getComicDetail(slug)).cover, broken),
      async () => bestPoster((await comicAPI.searchComics(title)).items, title, broken),
    ]),
  },
};

const tried = new Set();
let queue = Promise.resolve();

/**
 * Replace a poster that does not load, everywhere the title is saved. Each
 * poster is tried once per visit.
 * @param {string} kind
 * @param {{ slug: string, title: string, provider?: string, poster?: string }} item
 */
export const recoverPoster = async (kind, item) => {
  if (!KINDS[kind]) return;
  const { key: keyFor, stores, find } = KINDS[kind];
  const key = keyFor(item);
  const broken = item.poster || '';
  const mark = (poster) => `${kind}:${key}:${poster}`;
  if (tried.has(mark(broken))) return;
  tried.add(mark(broken));

  const save = (poster) => stores.forEach(({ replace, keyOf }) =>
    replace((entry) => keyOf(entry) === key && (entry.poster || '') === broken, poster));
  const known = stores
    .flatMap(({ read, keyOf }) => read().filter((entry) => keyOf(entry) === key))
    .find(({ poster }) => poster && !tried.has(mark(poster)));
  if (known) {
    save(known.poster);
    return;
  }
  const search = queue.then(() => find(item, broken));
  queue = search.then(() => new Promise((resolve) => { setTimeout(resolve, PAUSE_MS); }));
  const poster = await search;
  if (poster) save(poster);
};
