import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import authHandler from '../api/auth/[action].js';
import { authConfig, signToken, verifyToken } from '../api/_lib/session.js';
import syncHandler from '../api/sync.js';

const SECRET = 's'.repeat(32);
const ENV = {
  DISCORD_CLIENT_ID: 'client',
  DISCORD_CLIENT_SECRET: 'secret',
  AUTH_SECRET: SECRET,
  KV_REST_API_URL: 'https://kv.example',
  KV_REST_API_TOKEN: 'kv-token',
};
const realFetch = globalThis.fetch;
beforeEach(() => Object.assign(process.env, ENV));
afterEach(() => {
  Object.keys(ENV).forEach((k) => delete process.env[k]);
  globalThis.fetch = realFetch;
});

const call = async (handler, { method = 'GET', query = {}, cookie, body } = {}) => {
  const out = { headers: {} };
  const res = {
    setHeader: (k, v) => { out.headers[k] = v; },
    status: (code) => { out.status = code; return res; },
    json: (data) => { out.body = data; return res; },
    end: () => res,
  };
  await handler({ method, query, body, headers: { host: 'www.mrfunk.my.id', ...(cookie && { cookie }) } }, res);
  return out;
};
const cookieOf = (out, name) => [].concat(out.headers['Set-Cookie']).find((c) => c.startsWith(`${name}=`)).split(';')[0];
const session = (id = '1', seconds = 60) => `mf_session=${signToken('session', { id, name: 'Budi', avatar: null }, seconds, SECRET)}`;

test('tokens are rejected when altered, expired, or made for something else', () => {
  const token = signToken('session', { id: '1' }, 60, SECRET);
  assert.equal(verifyToken('session', token, SECRET).id, '1');
  assert.equal(verifyToken('login', token, SECRET), null);
  assert.equal(verifyToken('session', token, 'x'.repeat(32)), null);
  assert.equal(verifyToken('session', signToken('session', { id: '1' }, -1, SECRET), SECRET), null);
  const forged = `${Buffer.from('{"id":"2","use":"session","exp":9999999999}').toString('base64url')}.${token.split('.')[1]}`;
  assert.equal(verifyToken('session', forged, SECRET), null);
  for (const junk of [undefined, '', 'a', 'a.b', '..']) assert.equal(verifyToken('session', junk, SECRET), null);
});

test('login stays off until every setting is present and the secret is long', () => {
  assert.equal(authConfig({ ...ENV, AUTH_SECRET: 'short' }), null);
  assert.equal(authConfig({ ...ENV, DISCORD_CLIENT_ID: '' }), null);
  assert.ok(authConfig(ENV));
});

test('login, callback and me: the whole visit', async () => {
  const start = await call(authHandler, { query: { action: 'login', next: '/daftar' } });
  assert.equal(start.status, 302);
  const discord = new URL(start.headers.Location);
  assert.equal(discord.searchParams.get('redirect_uri'), 'https://www.mrfunk.my.id/api/auth/callback');

  globalThis.fetch = async (url) => Response.json(
    String(url).endsWith('/oauth2/token') ? { access_token: 't' } : { id: '42', username: 'budi', global_name: 'Budi', avatar: null },
  );
  const query = { action: 'callback', code: 'c', state: discord.searchParams.get('state') };
  const back = await call(authHandler, { query, cookie: cookieOf(start, 'mf_login') });
  assert.equal(back.headers.Location, '/daftar');
  const me = await call(authHandler, { query: { action: 'me' }, cookie: cookieOf(back, 'mf_session') });
  assert.deepEqual(me.body, { configured: true, sync: true, user: { id: '42', name: 'Budi', avatar: null } });
});

test('a callback without the matching browser state logs nobody in', async () => {
  globalThis.fetch = async () => assert.fail('Discord must not be asked');
  const start = await call(authHandler, { query: { action: 'login' } });
  const cookie = cookieOf(start, 'mf_login');
  for (const attempt of [
    { query: { action: 'callback', code: 'c', state: 'other' }, cookie },
    { query: { action: 'callback', code: 'c', state: 'x' } },
    { query: { action: 'callback', state: new URL(start.headers.Location).searchParams.get('state') }, cookie },
  ]) {
    const out = await call(authHandler, attempt);
    assert.equal(out.headers.Location, '/akun?login=gagal');
    assert.equal([].concat(out.headers['Set-Cookie']).some((c) => c.startsWith('mf_session')), false);
  }
});

test('the return path never leaves the site', async () => {
  globalThis.fetch = async (url) => Response.json(String(url).endsWith('/token') ? { access_token: 't' } : { id: '1', username: 'u' });
  for (const next of ['//evil.example', '/\\evil.example', 'https://evil.example', '/ok\r\nX: y', undefined]) {
    const start = await call(authHandler, { query: { action: 'login', next } });
    const state = new URL(start.headers.Location).searchParams.get('state');
    const back = await call(authHandler, { query: { action: 'callback', code: 'c', state }, cookie: cookieOf(start, 'mf_login') });
    assert.equal(back.headers.Location, '/akun', String(next));
  }
});

/** Upstash stand-in that keeps values in a Map. */
const fakeStore = () => {
  const data = new Map();
  globalThis.fetch = async (_url, { body }) => {
    const [command, key, value] = JSON.parse(body);
    if (command === 'SET') data.set(key, value);
    if (command === 'DEL') data.delete(key);
    return Response.json({ result: command === 'GET' ? data.get(key) ?? null : 'OK' });
  };
  return data;
};
const LIST = 'mrfunk_bookmarks_anime';
const withTitle = (id) => ({ stores: { [LIST]: [{ id, savedAt: 1 }] } });

test('sync merges devices of one account and keeps accounts apart', async () => {
  fakeStore();
  const post = (cookie, body) => call(syncHandler, { method: 'POST', cookie, body });
  await post(session('1'), withTitle('a'));
  const second = await post(session('1'), withTitle('b'));
  assert.deepEqual(second.body.stores[LIST].map((e) => e.id).sort(), ['a', 'b']);
  const stranger = await post(session('2'), {});
  assert.deepEqual(stranger.body.stores[LIST], []);
});

test('sync needs a login, and delete erases only the own copy', async () => {
  const data = fakeStore();
  assert.equal((await call(syncHandler, { method: 'POST', body: {} })).status, 401);
  assert.equal((await call(syncHandler, { method: 'POST', body: {}, cookie: session('1', -1) })).status, 401);
  assert.equal((await call(syncHandler, { method: 'GET', cookie: session() })).status, 405);
  await call(syncHandler, { method: 'POST', cookie: session('1'), body: {} });
  await call(syncHandler, { method: 'POST', cookie: session('2'), body: {} });
  await call(syncHandler, { method: 'DELETE', cookie: session('1') });
  assert.deepEqual([...data.keys()], ['sync:2']);
});

test('sync reports a storage outage instead of losing data silently', async () => {
  globalThis.fetch = async () => Response.json({ error: 'down' }, { status: 500 });
  assert.equal((await call(syncHandler, { method: 'POST', cookie: session(), body: {} })).status, 502);
});
