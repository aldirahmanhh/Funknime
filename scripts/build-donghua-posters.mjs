/**
 * Refresh src/data/donghuaPosters.json: npm run posters
 *
 * The donghua provider's image host refuses requests from other sites, so
 * posters come from AniList, or from Bangumi for titles AniList lacks. Doing
 * the matching here instead of in the browser keeps visitors clear of
 * AniList's limit (30 requests/minute).
 *
 * Existing entries are kept: a rerun only looks up new titles, and entries
 * corrected by hand survive. Review the printed matches before committing.
 */
import { readFile, writeFile } from 'node:fs/promises';
import { failureStatus } from '../src/services/http.js';
import { createMatcher, namesOf } from './donghuaMatch.mjs';

const OUT = new URL('../src/data/donghuaPosters.json', import.meta.url);
const SOURCE = 'https://www.sankavollerei.web.id/anime/donghua';
const COVER_PREFIX = 'https://s4.anilist.co/file/anilistcdn/media/anime/cover/medium/';
const PAUSE_MS = 3000; // 20 requests/minute; both sources allow 30
const BLOCK_WAIT_MS = 90_000; // the source blocks bursts for about a minute

const sleep = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });

/** Resolves to null for pages that do not exist; other failures stop the run. */
const getSource = async (path, retry = true) => {
  await sleep(PAUSE_MS);
  const res = await fetch(SOURCE + path, { signal: AbortSignal.timeout(30_000) });
  const body = await res.json().catch(() => null);
  const status = failureStatus(res.status, body);
  if (status === null) return body;
  if (status === 404) return null;
  if (!retry) throw new Error(`${path}: status ${status}`);
  await sleep(BLOCK_WAIT_MS);
  return getSource(path, false);
};

const loadCatalogue = async () => {
  const items = new Map();
  for (const letter of 'abcdefghijklmnopqrstuvwxyz') {
    for (let page = 1; page <= 20; page++) {
      const list = (await getSource(`/az-list/${letter}/${page}`))?.donghua_list ?? [];
      const before = items.size;
      list.forEach((item) => { if (item.slug) items.set(item.slug, item.title); });
      if (items.size === before) break;
    }
  }
  for (const path of ['/ongoing/1', '/ongoing/2', '/completed/1', '/completed/2', '/completed/3']) {
    const body = await getSource(path);
    (body?.ongoing_donghua ?? body?.completed_donghua ?? []).forEach((item) => items.set(item.slug, item.title));
  }
  return items;
};

const QUERY = `query($page:Int){Page(page:$page,perPage:50){
  pageInfo{hasNextPage}
  media(type:ANIME,countryOfOrigin:"CN",isAdult:false,sort:POPULARITY_DESC){
    title{romaji english native} synonyms coverImage{large}
  }
}}`;

const loadAniList = async () => {
  const media = [];
  for (let page = 1; ; page++) {
    const res = await fetch('https://graphql.anilist.co', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ query: QUERY, variables: { page } }),
    });
    if (!res.ok) throw new Error(`AniList page ${page}: status ${res.status}`);
    const { data } = await res.json();
    media.push(...data.Page.media);
    if (!data.Page.pageInfo.hasNextPage) return media;
    await sleep(PAUSE_MS);
  }
};

/** Exact match on Bangumi, in the shape of an AniList match. Null when there is none. */
const findOnBangumi = async (texts) => {
  for (const keyword of new Set(namesOf(texts))) {
    await sleep(1000);
    const res = await fetch('https://api.bgm.tv/v0/search/subjects?limit=10', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'User-Agent': 'mrfunk-posters (https://www.mrfunk.my.id)' },
      body: JSON.stringify({ keyword, filter: { type: [2] } }),
      signal: AbortSignal.timeout(30_000),
    }).catch(() => null);
    // A second source that is down only means fewer posters this time.
    const subjects = res?.ok ? (await res.json()).data ?? [] : [];
    const found = createMatcher(subjects.filter((s) => s.images?.common).map((s) => ({
      title: { romaji: null, english: s.name_cn, native: s.name },
      synonyms: [],
      coverImage: { large: s.images.common },
    })))(texts);
    if (found?.exact) return found;
  }
  return null;
};

const posters = JSON.parse(await readFile(OUT, 'utf8').catch(() => '{}'));
const catalogue = await loadCatalogue();
const wanted = [...catalogue].filter(([slug]) => !posters[slug]);
console.log(`${catalogue.size} judul di katalog, ${wanted.length} belum punya poster`);

const match = createMatcher(await loadAniList());
const missing = [];
for (const [slug, title] of wanted) {
  let found = match([title]);
  if (!found?.exact) {
    // The original title is only on the detail page, and matches far better.
    const detail = await getSource(`/detail/${encodeURIComponent(slug)}`);
    const names = [title, detail?.alter_title];
    found = match(names) ?? found;
    if (!found?.exact) found = await findOnBangumi(names) ?? found;
  }
  const cover = found?.entry.coverImage.large;
  // AniList answers with a stock picture for entries without a cover.
  if (cover && !cover.endsWith('/default.jpg')) {
    posters[slug] = cover.startsWith(COVER_PREFIX) ? cover.slice(COVER_PREFIX.length) : cover;
    const { english, romaji, native } = found.entry.title;
    console.log(`${found.exact ? 'OK   ' : 'SERI '} ${title} -> ${english || romaji || native}`);
  } else {
    missing.push(`${slug} (${title})`);
  }
}

const sorted = Object.fromEntries(Object.entries(posters).sort(([a], [b]) => a.localeCompare(b)));
await writeFile(OUT, `${JSON.stringify(sorted, null, 1)}\n`);
console.log(`\n${Object.keys(sorted).length} poster tersimpan, ${missing.length} tanpa padanan:\n${missing.join('\n')}`);
