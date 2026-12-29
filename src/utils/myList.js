import { normalizeKey } from './animeUtils.js';
import { markRemoved, readList, writeJSON } from './storage.js';

/**
 * The visitor's list. It lives in the former bookmark stores: an entry without
 * a status is an old bookmark and counts as "plan".
 *
 * `latest` is the newest episode known to exist, `seen` the newest one the
 * visitor has been shown. latest > seen means there is something new.
 */
const KEYS = {
  anime: 'mrfunk_bookmarks_anime',
  donghua: 'mrfunk_bookmarks_donghua',
  komik: 'mrfunk_bookmarks_komik',
};
export const KINDS = Object.keys(KEYS);
const MAX_ITEMS = 200;

export const STATUSES = ['watching', 'plan', 'done'];
export const statusLabel = (status, kind) => ({
  watching: kind === 'komik' ? 'Sedang dibaca' : 'Sedang ditonton',
  plan: 'Rencana',
  done: 'Selesai',
}[status]);

const withStatus = (entry) => (STATUSES.includes(entry.status) ? entry : { ...entry, status: 'plan' });

export const getList = (kind) => readList(KEYS[kind]).filter((e) => e?.id).map(withStatus);
export const getListEntry = (kind, id) => getList(kind).find((e) => e.id === id) ?? null;

export const animeListId = (provider, animeId) => `${provider}:${animeId}`;
/** What an entry id stands for: { slug, provider? }. */
export const parseListId = (kind, id) => {
  if (kind !== 'anime') return { slug: id };
  const cut = id.indexOf(':');
  return { slug: id.slice(cut + 1), provider: id.slice(0, cut) };
};

/** Page of an entry. Built from the id, never from stored or imported URLs. */
export const entryPath = (kind, id) => {
  const { slug, provider } = parseListId(kind, id);
  return `/${[kind, provider, slug].filter((part) => part !== undefined).map(encodeURIComponent).join('/')}`;
};

/** Add an entry or change its status. `entry`: { id, title, poster, latest? } */
export const saveToList = (kind, entry, status) => {
  const now = Date.now();
  const list = getList(kind);
  const known = list.find((e) => e.id === entry.id);
  const latest = entry.latest ?? known?.latest;
  const next = {
    ...known,
    id: entry.id,
    title: entry.title,
    poster: entry.poster || known?.poster || '',
    status,
    savedAt: known?.savedAt ?? now,
    updatedAt: now,
    ...(latest == null ? {} : { latest, seen: latest }),
  };
  writeJSON(KEYS[kind], [next, ...list.filter((e) => e.id !== entry.id)].slice(0, MAX_ITEMS));
};

/** New poster for every matching entry. Order and dates stay as they are. */
export const replaceListPoster = (kind, matches, poster) => {
  const list = getList(kind);
  if (list.some(matches)) writeJSON(KEYS[kind], list.map((e) => (matches(e) ? { ...e, poster } : e)));
};

export const removeFromList = (kind, id) => {
  markRemoved(KEYS[kind], id);
  writeJSON(KEYS[kind], getList(kind).filter((e) => e.id !== id));
};

/** Watching a planned title moves it along; other titles are left alone. */
export const markStarted = (kind, id) => {
  const entry = getListEntry(kind, id);
  if (entry?.status === 'plan') saveToList(kind, entry, 'watching');
};

/**
 * The title's page was opened: nothing is new any more. Another provider may
 * be ahead of the one on this page, so the higher number counts as seen.
 */
export const markSeen = (kind, id, newest) => {
  const entry = getListEntry(kind, id);
  if (!entry || newest == null) return;
  const latest = Math.max(newest, entry.latest ?? 0);
  if (entry.seen === latest && entry.latest === latest) return;
  writeJSON(KEYS[kind], getList(kind).map((e) => (e.id === id ? { ...e, seen: latest, latest } : e)));
};

export const hasNewEpisode = (entry) => entry.status !== 'done' && entry.latest > entry.seen;
export const countNew = () => KINDS.reduce((sum, kind) => sum + getList(kind).filter(hasNewEpisode).length, 0);

/**
 * Store newly found episode numbers. The first number for an entry becomes its
 * baseline, otherwise every old bookmark would light up at once.
 * @param {(entry: object) => number|null|undefined} latestOf
 */
export const updateLatest = (kind, latestOf) => {
  const list = getList(kind);
  let changed = false;
  const next = list.map((entry) => {
    const latest = latestOf(entry);
    if (!(latest > (entry.latest ?? -1))) return entry;
    changed = true;
    return { ...entry, latest, seen: entry.seen ?? latest };
  });
  if (changed) writeJSON(KEYS[kind], next);
};

/** Look up an anime by provider id first, then by title across providers. */
export const createAnimeLookup = (items) => {
  const byId = new Map(items.map((a) => [animeListId('otakudesu', a.animeId), a.episodes]));
  const byTitle = new Map(items.map((a) => [normalizeKey(a), a.episodes]));
  return (entry) => byId.get(entry.id) ?? byTitle.get(normalizeKey(entry));
};
