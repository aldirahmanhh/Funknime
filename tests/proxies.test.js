import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import imgProxy from '../api/img-proxy.js';
import desustream from '../api/desustream-page.js';
import trakteer from '../api/trakteer.js';

console.error = () => {};
const call = async (handler, query, extra = {}) => {
  const out = { headers: {} };
  const res = {
    setHeader: (k, v) => { out.headers[k.toLowerCase()] = v; },
    status: (code) => { out.status = code; return res; },
    json: (body) => { out.body = body; }, send: (body) => { out.body = body; }, end: () => {},
  };
  await handler({ method: 'GET', headers: {}, query, ...extra }, res);
  return out;
};

let fetched;
const upstream = (routes) => {
  globalThis.fetch = async (url) => {
    fetched.push(String(url));
    const make = routes[String(url)];
    if (!make) throw new Error(`unexpected fetch ${url}`);
    return make();
  };
};
beforeEach(() => { fetched = []; });
const image = (type) => () => new Response('img', { headers: { 'content-type': type } });

test('img-proxy serves an allowed raster image', async () => {
  const url = 'https://i2.wp.com/bacakomik.cx/a.jpg';
  upstream({ [url]: image('image/jpeg') });
  const r = await call(imgProxy, { url });
  assert.equal(r.status, 200);
  assert.equal(String(r.body), 'img');
});

test('img-proxy blocks look-alike Photon paths, other hosts and SVG', async () => {
  for (const url of ['https://i2.wp.com/bacakomik.evil.com/x.jpg', 'https://i2.wp.com/evil.com/x.jpg', 'https://evilbacakomik.cx/x.jpg', 'http://bacakomik.cx/x.jpg']) {
    assert.equal((await call(imgProxy, { url })).status, 403, url);
  }
  assert.deepEqual(fetched, []);
  upstream({ 'https://bacakomik.cx/x.svg': image('image/svg+xml') });
  assert.equal((await call(imgProxy, { url: 'https://bacakomik.cx/x.svg' })).status, 502);
});

test('img-proxy refuses a redirect that leaves the allowlist', async () => {
  const from = 'https://bacakomik.cx/go';
  upstream({ [from]: () => new Response(null, { status: 302, headers: { location: 'https://169.254.169.254/latest' } }) });
  assert.equal((await call(imgProxy, { url: from })).status, 403);
  assert.deepEqual(fetched, [from]);
});

test('img-proxy enforces the size cap without a content-length', async () => {
  const url = 'https://bacakomik.cx/big.jpg';
  upstream({ [url]: () => new Response(new Uint8Array(5 * 1024 * 1024), { headers: { 'content-type': 'image/jpeg' } }) });
  assert.equal((await call(imgProxy, { url })).status, 413);
});

test('proxies answer 400, not a crash, on missing or repeated params', async () => {
  for (const handler of [imgProxy, desustream]) {
    assert.equal((await call(handler, {})).status, 400);
    assert.equal((await call(handler, { url: ['a', 'b'] })).status, 400);
  }
});

test('proxied upstream HTML is always sandboxed into an opaque origin', async () => {
  const url = 'https://desustream.info/x';
  upstream({ [url]: () => new Response('<head></head><script src="/p.js"></script>') });
  const r = await call(desustream, { url, raw: '1' });
  assert.equal(r.status, 200);
  assert.match(r.headers['content-security-policy'], /^sandbox allow-scripts;/);
  assert.doesNotMatch(r.headers['content-security-policy'], /allow-same-origin/);
  assert.match(r.body, /src="https:\/\/desustream\.info\/p\.js"/);
});

test('an IP-locked video falls back to the upstream page with dead-source reporting', async () => {
  const url = 'https://desustream.info/x';
  const file = 'https://r1.googlevideo.com/videoplayback?ip=1.2.3.4&mime=video/mp4';
  const methods = [];
  globalThis.fetch = async (target, init) => {
    if (String(target) === url) return new Response(`<head></head><video><source src="${file}" type="video/mp4"></video>`);
    methods.push(init?.method ?? 'GET');
    return new Response(null, { status: init?.method === 'HEAD' ? 200 : 403 });
  };
  const r = await call(desustream, { url });
  assert.deepEqual(methods, ['GET']);
  assert.match(r.body, /<video><source/);
  assert.match(r.body, /funknime:dead-source/);
});

test('a refused or unreachable player page tells the watch page to move on', async () => {
  const url = 'https://desustream.info/x';
  for (const [answer, status, blocked] of [
    [() => new Response('no', { status: 403 }), '403', true],
    [() => { throw new Error('timeout'); }, '0', true],
    [() => new Response('gone', { status: 404 }), '404', false],
  ]) {
    upstream({ [url]: answer });
    const r = await call(desustream, { url });
    assert.equal(r.status, 200);
    assert.equal(r.headers['x-upstream-status'], status);
    assert.match(r.headers['content-type'], /text\/html/);
    assert.ok(r.body.includes(`'funknime:dead-source', blocked: ${blocked}`), status);
  }
});

test('dead placeholders and private video hosts produce the dead-source page', async () => {
  const url = 'https://desustream.info/x';
  for (const file of ['https://cdn.odcloud.net/', 'https://127.0.0.1/a.mp4', 'http://internal/a.mp4']) {
    fetched = [];
    upstream({ [url]: () => new Response(`<script>x={file:"${file}"}</script>`) });
    const r = await call(desustream, { url });
    assert.match(r.body, /funknime:dead-source/, file);
    assert.deepEqual(fetched, [url], file);
  }
});

test('trakteer hides upstream failures and no longer answers donor lookups', async () => {
  process.env.TRAKTEER_API_KEY = 'k';
  assert.equal((await call(trakteer, { action: 'quantity', email: 'a@b.co' })).status, 400);
  globalThis.fetch = async () => new Response('{"message":"Unauthorized"}', { status: 401 });
  const failed = await call(trakteer, {});
  assert.equal(failed.status, 502);
  assert.equal(failed.headers['cache-control'], undefined);
});
