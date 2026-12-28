/**
 * Discord login (OAuth2 code flow, scope `identify`).
 *
 *   GET  /api/auth/me        { configured, sync, user }
 *   GET  /api/auth/login     redirect to Discord; ?next=/path returns there
 *   GET  /api/auth/callback  Discord sends the visitor back here
 *   POST /api/auth/logout
 *
 * Env: DISCORD_CLIENT_ID, DISCORD_CLIENT_SECRET, AUTH_SECRET (32+ characters).
 */
import { randomBytes } from 'node:crypto';
import { firstParam } from '../_lib/safeFetch.js';
import {
  authConfig, cookieHeader, readCookie, SESSION_COOKIE, SESSION_SECONDS, sessionUser, signToken, verifyToken,
} from '../_lib/session.js';
import { hasStore } from '../_lib/store.js';

const DISCORD_API = 'https://discord.com/api/v10';
const STATE_COOKIE = 'mf_login';
const STATE_SECONDS = 10 * 60;
const FAILED_PATH = '/akun?login=gagal';

const redirect = (res, location, cookies = []) => {
  if (cookies.length > 0) res.setHeader('Set-Cookie', cookies);
  res.setHeader('Location', location);
  return res.status(302).end();
};

// Discord only accepts redirect URIs registered by the owner, so a forged Host
// header cannot send a login code anywhere else.
const callbackUrl = (req) => {
  const host = req.headers['x-forwarded-host'] ?? req.headers.host;
  const protocol = /^(localhost|127\.0\.0\.1)(:|$)/.test(host) ? 'http' : 'https';
  return `${protocol}://${host}/api/auth/callback`;
};

/** Only paths on this site; "//evil.com" and "/\evil.com" leave it. */
const safePath = (value) => (/^\/(?![/\\])[^\s\\]*$/.test(value ?? '') ? value : '/akun');

const login = (req, res, config) => {
  const nonce = randomBytes(16).toString('hex');
  const state = signToken('login', { nonce, next: safePath(firstParam(req.query.next)) }, STATE_SECONDS, config.secret);
  const params = new URLSearchParams({
    response_type: 'code',
    client_id: config.clientId,
    scope: 'identify',
    redirect_uri: callbackUrl(req),
    state: nonce,
  });
  return redirect(res, `https://discord.com/oauth2/authorize?${params}`, [cookieHeader(STATE_COOKIE, state, STATE_SECONDS)]);
};

const fetchDiscordUser = async (code, redirectUri, config) => {
  const tokenRes = await fetch(`${DISCORD_API}/oauth2/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'authorization_code',
      code,
      redirect_uri: redirectUri,
      client_id: config.clientId,
      client_secret: config.clientSecret,
    }),
    signal: AbortSignal.timeout(8000),
  });
  if (!tokenRes.ok) throw new Error(`token status ${tokenRes.status}`);
  const { access_token: accessToken } = await tokenRes.json();
  const userRes = await fetch(`${DISCORD_API}/users/@me`, {
    headers: { Authorization: `Bearer ${accessToken}` },
    signal: AbortSignal.timeout(8000),
  });
  if (!userRes.ok) throw new Error(`user status ${userRes.status}`);
  return userRes.json();
};

const callback = async (req, res, config) => {
  const forgetState = cookieHeader(STATE_COOKIE, '', 0);
  const state = verifyToken('login', readCookie(req, STATE_COOKIE), config.secret);
  const code = firstParam(req.query.code);
  // No code means the visitor pressed Cancel on Discord.
  if (!state || state.nonce !== firstParam(req.query.state) || !code) return redirect(res, FAILED_PATH, [forgetState]);
  try {
    const user = await fetchDiscordUser(code, callbackUrl(req), config);
    const session = signToken('session', {
      id: String(user.id),
      name: String(user.global_name || user.username).slice(0, 64),
      avatar: user.avatar ? `https://cdn.discordapp.com/avatars/${user.id}/${user.avatar}.png?size=96` : null,
    }, SESSION_SECONDS, config.secret);
    return redirect(res, state.next, [cookieHeader(SESSION_COOKIE, session, SESSION_SECONDS), forgetState]);
  } catch (err) {
    console.error('[auth] Discord login failed:', err.message);
    return redirect(res, FAILED_PATH, [forgetState]);
  }
};

export default async function handler(req, res) {
  const action = firstParam(req.query?.action);
  const config = authConfig();
  res.setHeader('Cache-Control', 'no-store');

  if (action === 'me' && req.method === 'GET') {
    return res.status(200).json({ configured: config !== null, sync: hasStore(), user: sessionUser(req, config) });
  }
  if (action === 'logout' && req.method === 'POST') {
    res.setHeader('Set-Cookie', cookieHeader(SESSION_COOKIE, '', 0));
    return res.status(200).json({ ok: true });
  }
  if (req.method !== 'GET' || !['login', 'callback'].includes(action)) return res.status(404).json({ error: 'Not found' });
  if (!config) return res.status(503).json({ error: 'Login is not configured' });
  return action === 'login' ? login(req, res, config) : callback(req, res, config);
}
