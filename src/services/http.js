// Shared HTTP layer for every data provider: two-layer cache, rate limiter,
// in-flight dedupe, and strict error handling.

export class APIError extends Error {
  constructor(message, statusCode = null) {
    super(message);
    this.name = 'APIError';
    this.statusCode = statusCode;
  }
}

const SECOND = 1000;
const MINUTE = 60 * SECOND;
const DAY = 24 * 60 * MINUTE;

// ── Cache ──────────────────────────────────────────────
// L1 = memory, L2 = localStorage. Entries outlive their `expiry` until
// `staleUntil`, so a provider outage can fall back to the last good answer.
const LS_PREFIX = 'fnk_cache_';
const L1_MAX_ENTRIES = 100;
const LS_MAX_ENTRIES = 60;
// History and bookmarks share the same localStorage quota: huge payloads
// (the ~500 KB A-Z list) stay in memory only.
const LS_MAX_CHARS = 200_000;
const L1 = new Map();

export const cachePolicy = (url) => {
  // Streaming/chapter answers carry signed URLs that die quickly: never stale.
  if (/\/(server|episode|chapter)\//.test(url)) return { ttl: 3 * MINUTE, stale: 0 };
  if (url.includes('/search')) return { ttl: 3 * MINUTE, stale: DAY };
  if (/\/(genres?|unlimited|schedule|list)(\/|\?|$)/.test(url)) return { ttl: 30 * MINUTE, stale: DAY };
  return { ttl: 10 * MINUTE, stale: DAY };
};

const pruneStorage = () => {
  const now = Date.now();
  const alive = [];
  for (const key of Object.keys(localStorage)) {
    if (!key.startsWith(LS_PREFIX)) continue;
    let entry = null;
    try { entry = JSON.parse(localStorage.getItem(key)); } catch { /* corrupt entry */ }
    if (!entry || now > (entry.staleUntil ?? entry.expiry ?? 0)) localStorage.removeItem(key);
    else alive.push({ key, expiry: entry.expiry });
  }
  const excess = alive.length - LS_MAX_ENTRIES + 1;
  if (excess > 0) {
    alive.sort((a, b) => a.expiry - b.expiry).slice(0, excess)
      .forEach(({ key }) => localStorage.removeItem(key));
  }
};

const readCache = (url) => {
  const hit = L1.get(url);
  if (hit) return hit;
  try {
    const raw = localStorage.getItem(LS_PREFIX + url);
    const entry = raw ? JSON.parse(raw) : null;
    if (entry) L1.set(url, entry);
    return entry;
  } catch {
    return null; // storage unavailable or corrupt entry
  }
};

const writeCache = (url, data) => {
  const { ttl, stale } = cachePolicy(url);
  const expiry = Date.now() + ttl;
  const entry = { data, expiry, staleUntil: expiry + stale };
  L1.delete(url);
  L1.set(url, entry);
  if (L1.size > L1_MAX_ENTRIES) L1.delete(L1.keys().next().value);
  try {
    const raw = JSON.stringify(entry);
    if (raw.length > LS_MAX_CHARS) return;
    pruneStorage();
    localStorage.setItem(LS_PREFIX + url, raw);
  } catch { /* quota exceeded or storage unavailable: L1 only */ }
};

// ── Rate limiter ───────────────────────────────────────
// Upstream allows 45 requests/minute. Browsing stops at 40 so playback
// (priority) always has a few slots left.
const NORMAL_LIMIT = 40;
const PRIORITY_LIMIT = 45;
const MAX_QUEUE_WAIT = 20 * SECOND;
const sent = [];

const sleep = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });

const acquireSlot = async (priority) => {
  const limit = priority ? PRIORITY_LIMIT : NORMAL_LIMIT;
  const deadline = Date.now() + MAX_QUEUE_WAIT;
  for (;;) {
    const now = Date.now();
    while (sent.length > 0 && now - sent[0] > MINUTE) sent.shift();
    if (sent.length < limit) {
      sent.push(now);
      return;
    }
    if (now >= deadline) throw new APIError('Server sedang sibuk. Tunggu sebentar lalu coba lagi.', 429);
    await sleep(SECOND);
  }
};

// ── Requests ───────────────────────────────────────────
const REQUEST_TIMEOUT = 20 * SECOND;

const send = async (url) => {
  try {
    return await fetch(url, {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT),
    });
  } catch (err) {
    if (err?.name === 'TimeoutError') throw new APIError('Server terlalu lama merespons. Coba lagi.', 504);
    throw new APIError('Gagal terhubung ke server. Periksa koneksi internet.');
  }
};

// Upstream reports failures inconsistently: 5xx with a JSON body, or HTTP 200
// with { success: false, message: "...status code 403" }. Both are errors and
// must never reach the UI (or the cache) as data.
export const failureStatus = (httpStatus, body) => {
  const failed = httpStatus >= 400 || !body || typeof body !== 'object'
    || body.success === false || body.ok === false || body.status === 'error';
  if (!failed) return null;
  if (httpStatus >= 400 && httpStatus !== 500) return httpStatus;
  const nested = String(body?.message ?? '').match(/status code (\d{3})/)?.[1];
  return nested ? Number(nested) : (httpStatus >= 400 ? httpStatus : 502);
};

const request = async (url, priority) => {
  await acquireSlot(priority);
  let response = await send(url);
  if (response.status === 429) {
    await sleep(3 * SECOND);
    await acquireSlot(priority);
    response = await send(url);
  }
  let body = null;
  try { body = await response.json(); } catch { /* non-JSON body: handled below */ }

  const status = failureStatus(response.status, body);
  if (status === null) return body;
  if (status === 404) throw new APIError('Konten tidak ditemukan.', 404);
  if (status === 429) throw new APIError('Server sedang sibuk. Coba lagi dalam beberapa detik.', 429);
  throw new APIError(`Sumber data sedang bermasalah (${status}). Coba lagi nanti.`, status);
};

// Two components asking for the same URL share one request. An aborted caller
// stops waiting immediately; the shared request still finishes into the cache.
const inflight = new Map();

const abortError = () => new DOMException('Aborted', 'AbortError');

const untilAborted = (promise, signal) => {
  if (!signal) return promise;
  return new Promise((resolve, reject) => {
    const onAbort = () => reject(abortError());
    signal.addEventListener('abort', onAbort, { once: true });
    promise.then(resolve, reject).finally(() => signal.removeEventListener('abort', onAbort));
  });
};

/**
 * GET a JSON endpoint through cache, dedupe and rate limiter.
 * @param {string} url
 * @param {{ priority?: boolean, signal?: AbortSignal }} [options]
 */
export const fetchJSON = async (url, { priority = false, signal } = {}) => {
  if (signal?.aborted) throw abortError();
  const cached = readCache(url);
  if (cached && Date.now() <= cached.expiry) return cached.data;

  let pending = inflight.get(url);
  if (!pending) {
    pending = request(url, priority)
      .then((data) => { writeCache(url, data); return data; })
      .finally(() => inflight.delete(url));
    inflight.set(url, pending);
  }

  try {
    return await untilAborted(pending, signal);
  } catch (err) {
    const canServeStale = err?.name !== 'AbortError' && err?.statusCode !== 404
      && cached && Date.now() <= (cached.staleUntil ?? 0);
    if (canServeStale) return cached.data;
    throw err;
  }
};
