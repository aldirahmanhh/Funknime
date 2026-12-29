import { createHmac, timingSafeEqual } from 'node:crypto';

/**
 * Stateless login: the session is a signed cookie, no database involved.
 * `use` separates token purposes, so a login state can never act as a session.
 */
const MIN_SECRET_LENGTH = 32;
export const SESSION_COOKIE = 'mf_session';
export const SESSION_SECONDS = 30 * 24 * 60 * 60;

/** Discord login settings, or null while the site owner has not set them. */
export const authConfig = (env = process.env) => {
  const { DISCORD_CLIENT_ID: clientId, DISCORD_CLIENT_SECRET: clientSecret, AUTH_SECRET: secret } = env;
  return clientId && clientSecret && secret?.length >= MIN_SECRET_LENGTH ? { clientId, clientSecret, secret } : null;
};

const mac = (body, secret) => createHmac('sha256', secret).update(body).digest();

export const signToken = (use, payload, seconds, secret) => {
  const exp = Math.floor(Date.now() / 1000) + seconds;
  const body = Buffer.from(JSON.stringify({ ...payload, use, exp })).toString('base64url');
  return `${body}.${mac(body, secret).toString('base64url')}`;
};

/** Payload of a genuine, unexpired token made for `use`; otherwise null. */
export const verifyToken = (use, token, secret) => {
  const [body, signature] = String(token ?? '').split('.');
  if (!body || !signature) return null;
  const given = Buffer.from(signature, 'base64url');
  const expected = mac(body, secret);
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;
  const payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
  return payload.use === use && payload.exp > Date.now() / 1000 ? payload : null;
};

export const readCookie = (req, name) => {
  const pair = String(req.headers?.cookie ?? '').split(/;\s*/).find((c) => c.startsWith(`${name}=`));
  return pair ? pair.slice(name.length + 1) : null;
};

/** Token characters are cookie-safe, so the value needs no encoding. */
export const cookieHeader = (name, value, maxAge) =>
  `${name}=${value}; Path=/api; Max-Age=${maxAge}; HttpOnly; Secure; SameSite=Lax`;

export const sessionUser = (req, config) => {
  const session = config && verifyToken('session', readCookie(req, SESSION_COOKIE), config.secret);
  return session ? { id: session.id, name: session.name, avatar: session.avatar } : null;
};
