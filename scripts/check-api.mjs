/**
 * Provider health check: npm run check:api
 *
 * Calls every list/search/detail endpoint the site depends on and reports
 * which ones answer with usable data. Requests are spaced out because the
 * upstream bans clients that burst or probe unknown paths, so only list
 * endpoints the app really uses.
 */
import { failureStatus } from '../src/services/http.js';

const ROOT = 'https://www.sankavollerei.web.id';
const PAUSE_MS = 3000; // 20 requests/minute; upstream allows 30 and bans repeat offenders

const list = (pick) => (body) => pick(body)?.length > 0;
const animeList = list((b) => b.data?.animeList);
const komikList = list((b) => b.komikList);

const CHECKS = [
  ['Otakudesu', '/anime/home', list((b) => b.data?.ongoing?.animeList)],
  ['Otakudesu', '/anime/schedule', list((b) => b.data)],
  ['Otakudesu', '/anime/ongoing-anime?page=1', animeList],
  ['Otakudesu', '/anime/complete-anime?page=1', animeList],
  ['Otakudesu', '/anime/genre', list((b) => b.data?.genreList)],
  ['Otakudesu', '/anime/genre/action', animeList],
  ['Otakudesu', '/anime/unlimited', list((b) => b.data?.list)],
  ['Otakudesu', '/anime/search/naruto', animeList],
  ['Samehadaku', '/anime/samehadaku/ongoing', animeList],
  ['Samehadaku', '/anime/samehadaku/completed', animeList],
  ['Samehadaku', '/anime/samehadaku/schedule', list((b) => b.data?.days)],
  ['Samehadaku', '/anime/samehadaku/genres', list((b) => b.data?.genreList)],
  ['Samehadaku', '/anime/samehadaku/list', list((b) => b.data?.list)],
  ['Samehadaku', '/anime/samehadaku/search?q=naruto', animeList],
  ['Samehadaku', '/anime/samehadaku/anime/one-piece', list((b) => b.data?.episodeList)],
  ['Animekompi', '/anime/animekompi/search?q=naruto', list((b) => b.data)],
  ['Animekompi', '/anime/animekompi/detail/black-clover-2nd-season', list((b) => b.data?.episodes)],
  ['Animekompi', '/anime/animekompi/episode/psyren-episode-10-subtitle-indonesia', list((b) => b.data?.mirrors)],
  ['Stream', '/anime/stream/search/naruto', list((b) => b.data)],
  ['Stream', '/anime/stream/anime/naruto', list((b) => b.data?.episodes)],
  ['Donghua', '/anime/donghua/ongoing/1', list((b) => b.ongoing_donghua)],
  ['Donghua', '/anime/donghua/completed/1', list((b) => b.completed_donghua)],
  ['Donghua', '/anime/donghua/genres', list((b) => b.data)],
  ['Donghua', '/anime/donghua/genres/action/1', list((b) => b.data)],
  ['Donghua', '/anime/donghua/az-list/a/1', list((b) => b.donghua_list)],
  ['Donghua', '/anime/donghua/search/soul', list((b) => b.data)],
  ['Komik', '/comic/bacakomik/latest', komikList],
  ['Komik', '/comic/bacakomik/populer', komikList],
  ['Komik', '/comic/bacakomik/top', komikList],
  ['Komik', '/comic/bacakomik/recomen', komikList],
  ['Komik', '/comic/bacakomik/komikberwarna/1', komikList],
  ['Komik', '/comic/bacakomik/only/manhwa?page=1', komikList],
  ['Komik', '/comic/bacakomik/genres', list((b) => b.genres)],
  ['Komik', '/comic/bacakomik/genre/action?page=1', komikList],
  ['Komik', '/comic/bacakomik/search/naruto?page=1', komikList],
  ['Komik', '/comic/bacakomik/detail/nano-machine', list((b) => b.detail?.chapters)],
  ['Komik', '/comic/bacakomik/chapter/nano-machine-chapter-1', list((b) => b.images)],
];

let failures = 0;
for (const [provider, path, isUsable] of CHECKS) {
  const started = performance.now();
  let problem = null;
  try {
    const res = await fetch(ROOT + path, { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(30_000) });
    const body = await res.json().catch(() => null);
    const status = failureStatus(res.status, body);
    if (status !== null) problem = `status ${status}`;
    else if (!isUsable(body)) problem = 'bentuk data berubah atau kosong';
  } catch (err) {
    problem = err.message;
  }
  if (problem) failures++;
  const ms = Math.round(performance.now() - started);
  console.log(`${problem ? 'GAGAL' : 'OK   '} ${provider.padEnd(11)} ${path} (${ms} ms)${problem ? ` - ${problem}` : ''}`);
  await new Promise((resolve) => { setTimeout(resolve, PAUSE_MS); });
}
console.log(`\n${CHECKS.length - failures}/${CHECKS.length} endpoint sehat`);
process.exitCode = failures > 0 ? 1 : 0;
