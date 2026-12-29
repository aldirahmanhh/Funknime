/**
 * Allowlisted server-side fetch shared by the proxies.
 *
 * Redirects are followed by hand so every hop is checked: an open redirect on
 * an allowed host must not turn the proxy into a fetcher for any other host.
 */
const MAX_REDIRECTS = 3;

export class BlockedUrlError extends Error {}

/**
 * True when the hostname equals an allowed host or is a subdomain of one.
 * @param {string} hostname
 * @param {string[]} hosts
 */
export const matchesHost = (hostname, hosts) => {
  const h = String(hostname).toLowerCase();
  return hosts.some((allowed) => h === allowed || h.endsWith(`.${allowed}`));
};

/** First value of a query param that may arrive repeated (`?url=a&url=b`). */
export const firstParam = (value) => String((Array.isArray(value) ? value[0] : value) ?? '').trim();

/**
 * @param {URL} url
 * @param {{ isAllowed: (url: URL) => boolean, headers?: Object, timeoutMs?: number }} options
 * @returns {Promise<Response>}
 * @throws {BlockedUrlError} when the URL or any redirect target is not allowed
 */
export async function safeFetch(url, { isAllowed, headers, timeoutMs = 10000 }) {
  const signal = AbortSignal.timeout(timeoutMs);
  let current = url;
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    if (current.protocol !== 'https:' || !isAllowed(current)) {
      throw new BlockedUrlError(current.hostname);
    }
    const res = await fetch(current, { headers, signal, redirect: 'manual' });
    const location = res.status >= 300 && res.status < 400 ? res.headers.get('location') : null;
    if (!location) return res;
    await res.body?.cancel();
    current = new URL(location, current);
  }
  throw new BlockedUrlError('too many redirects');
}

/**
 * Read a body without ever buffering more than `maxBytes`.
 * @returns {Promise<Buffer|null>} null when the body is larger than the cap
 */
export async function readCapped(res, maxBytes) {
  if (Number(res.headers.get('content-length')) > maxBytes) {
    await res.body?.cancel();
    return null;
  }
  const chunks = [];
  let total = 0;
  for await (const chunk of res.body ?? []) {
    total += chunk.byteLength;
    if (total > maxBytes) return null;
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}
