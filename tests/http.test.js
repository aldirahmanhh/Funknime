import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

const memory = new Map();
globalThis.localStorage = new Proxy({
  getItem: (k) => memory.get(k) ?? null,
  setItem: (k, v) => memory.set(k, String(v)),
  removeItem: (k) => memory.delete(k),
}, { ownKeys: () => [...memory.keys()], getOwnPropertyDescriptor: () => ({ enumerable: true, configurable: true }) });

const { fetchJSON, failureStatus } = await import('../src/services/http.js');

let calls;
const reply = (status, body) => {
  globalThis.fetch = async () => { calls++; return new Response(JSON.stringify(body), { status }); };
};
beforeEach(() => { calls = 0; memory.clear(); });

const MINUTE = 60_000;
const at = async (time, run) => {
  const realNow = Date.now;
  Date.now = () => time;
  try { return await run(); } finally { Date.now = realNow; }
};
const settle = () => new Promise((r) => { setTimeout(r, 5); });
/** Fires `count` requests at once and tells how many left immediately. */
const burst = async (name, count, options) => {
  const ctrl = new AbortController();
  const before = calls;
  const all = Array.from({ length: count }, (_, i) =>
    fetchJSON(`https://x.test/${name}${i}`, { ...options, signal: ctrl.signal }).catch(() => {}));
  await settle();
  ctrl.abort();
  await Promise.all(all);
  return calls - before;
};

test('no mix of requests passes 25 per minute, and playback keeps its slots', async () => {
  reply(200, { data: 1 });
  await at(Date.now(), async () => {
    assert.equal(await burst('bg', 30, { background: true }), 10);
    assert.equal(await burst('page', 30), 10);
    assert.equal(await burst('play', 30, { priority: true }), 5);
  });
  assert.equal(calls, 25);
});

test('requests of another tab or before a reload count too', async () => {
  reply(200, { data: 1 });
  const now = Date.now();
  memory.set('fnk_api_usage', JSON.stringify({ sent: Array(18).fill(now - 1000), blockedUntil: 0 }));
  assert.equal(await at(now, () => burst('tab', 10)), 2);
  assert.equal(await at(now + MINUTE + 1, () => burst('later', 10)), 10);
});

test('a 429 is never retried and silences every request for 90 seconds', async () => {
  const now = Date.now();
  reply(429, { status: 'Too Many Requests' });
  await at(now, () => assert.rejects(fetchJSON('https://x.test/limit'), (e) => e.statusCode === 429));
  reply(200, { data: 1 });
  await at(now + 89_000, () =>
    assert.rejects(fetchJSON('https://x.test/episode/z', { priority: true }), (e) => e.statusCode === 429 && /1 detik/.test(e.message)));
  assert.equal(calls, 1);
  assert.deepEqual(await at(now + 90_000, () => fetchJSON('https://x.test/episode/z')), { data: 1 });
});

test('a queued request is dropped once nobody waits for it', async () => {
  reply(200, { data: 1 });
  memory.set('fnk_api_usage', JSON.stringify({ sent: Array(20).fill(Date.now() - MINUTE + 500), blockedUntil: 0 }));
  assert.equal(await burst('left', 5), 0);
  await new Promise((r) => { setTimeout(r, 1200); });
  assert.equal(calls, 0);
});

test('HTTP 200 carrying success:false is an error and is not cached', async () => {
  const url = 'https://x.test/a';
  reply(200, { success: false, message: 'Request failed with status code 403' });
  await assert.rejects(fetchJSON(url), (e) => e.name === 'APIError' && e.statusCode === 403);
  reply(200, { data: [1] });
  assert.deepEqual(await fetchJSON(url), { data: [1] });
});

test('a 5xx JSON body is an error, never data', async () => {
  reply(500, { status: 'success', message: 'Error fetching data' });
  await assert.rejects(fetchJSON('https://x.test/b'), (e) => e.statusCode === 500);
});

test('an expired answer is served while the source is down, except for streams', async () => {
  const realNow = Date.now;
  try {
    for (const [url, servesStale] of [['https://x.test/home', true], ['https://x.test/server/abc', false]]) {
      reply(200, { data: 'old' });
      await fetchJSON(url);
      Date.now = () => realNow() + 60 * 60 * 1000;
      reply(502, {});
      if (servesStale) assert.deepEqual(await fetchJSON(url), { data: 'old' });
      else await assert.rejects(fetchJSON(url));
      Date.now = realNow;
    }
  } finally { Date.now = realNow; }
});

test('parallel callers share one request; aborting one leaves the other alone', async () => {
  let release;
  globalThis.fetch = () => { calls++; return new Promise((r) => { release = () => r(new Response('{"data":1}')); }); };
  const ctrl = new AbortController();
  const aborted = fetchJSON('https://x.test/shared', { signal: ctrl.signal });
  const kept = fetchJSON('https://x.test/shared');
  await new Promise((r) => { setTimeout(r, 5); });
  ctrl.abort();
  await assert.rejects(aborted, { name: 'AbortError' });
  release();
  assert.deepEqual(await kept, { data: 1 });
  assert.equal(calls, 1);
});

test('failureStatus prefers the upstream code hidden in the message', () => {
  assert.equal(failureStatus(200, { ok: true, data: {} }), null);
  assert.equal(failureStatus(500, { success: false, message: 'Request failed with status code 404' }), 404);
  assert.equal(failureStatus(200, null), 502);
});
