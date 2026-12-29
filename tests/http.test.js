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
beforeEach(() => { calls = 0; });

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
