/**
 * img-proxy.js — Vercel serverless image proxy for comic/manga assets.
 *
 * Some comic CDNs use hotlink protection that blocks requests with a Referer
 * header. The global Referrer-Policy in vercel.json sends the origin as
 * Referer even when <img referrerPolicy="no-referrer"> is set, because HTTP
 * response headers override the HTML attribute. This proxy fetches the image
 * server-side without any Referer, then streams it back to the browser.
 *
 * Usage: GET /api/img-proxy?url=<encoded-image-url>
 */

// Allowlist: proxy images from known domains
// Expanded to handle potential API changes (new image CDNs, mirrors, etc.)
const ALLOWED_HOSTS = new Set([
  // komiku.org (legacy, kept for compatibility)
  'img.komiku.org',
  'thumbnail.komiku.org',
  'komiku.org',
  'cdn.komiku.org',
  'images.komiku.org',
  'static.komiku.org',
  'i.komiku.org',
  's2.komiku.org',
  'cdn-img.komiku.org',
  'imgcdn.komiku.org',
  // Other manga/comic hosts
  'mangakakalot.com',
  'images.mangakakalot.com',
  'img.manganelo.com',
  'chap.manganelo.com',
  // BacaKomik — covers hosted on WordPress CDN (i2.wp.com/bacakomik.my)
  'bacakomik.my',
  'bacakomik.xyz',
  'i2.wp.com',
  // BacaKomik chapter image CDNs (per provider docs)
  'imageainewgeneration.lol',
  'himmga.lat',
  'gaimgame.pics',
  // Komikstation — chapter images hosted on klikcdn, covers on komikstation.org
  // (kept for history posters from the previous provider)
  'img.klikcdn.com',
  'komikstation.org',
  // Westmanga — covers + chapter images on storage.westmanga.blog
  'storage.westmanga.blog',
  'westmanga.blog',
]);

// Max response size to stream (10 MB safety cap)
const MAX_BYTES = 10 * 1024 * 1024;

const logError = (...args) => console.error('[img-proxy]', ...args);

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const rawUrl = req.query.url;
  if (!rawUrl || typeof rawUrl !== 'string') {
    return res.status(400).json({ error: 'Missing url parameter' });
  }

  let parsed;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return res.status(400).json({ error: 'Invalid url parameter' });
  }

  // Only allow https
  if (parsed.protocol !== 'https:') {
    return res.status(400).json({ error: 'Only https URLs allowed' });
  }

  // Only allow known comic/manga hosts (exact or suffix match for subdomains)
  // i2.wp.com is WordPress Photon — can proxy arbitrary hosts via path like
  // /attacker.com/evil.jpg. Restrict to bacakomik paths only to prevent indirect SSRF.
  if (parsed.hostname === 'i2.wp.com' || parsed.hostname.endsWith('.i2.wp.com')) {
    if (!parsed.pathname.startsWith('/bacakomik.')) {
      logError('Blocked i2.wp.com non-bacakomik path:', parsed.pathname);
      return res.status(403).json({ error: 'Host not allowed' });
    }
  }

  const isAllowed = 
    ALLOWED_HOSTS.has(parsed.hostname) ||
    Array.from(ALLOWED_HOSTS).some(h => parsed.hostname.endsWith(`.${h}`));
  
  if (!isAllowed) {
    logError('Blocked hostname:', parsed.hostname);
    return res.status(403).json({ error: 'Host not allowed' });
  }

  // Fetch without Referer — this is the key: no Referer header bypasses hotlink protection
  let upstream;
  try {
    upstream = await fetch(parsed.toString(), {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept': 'image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8',
        // Explicitly no Referer header
      },
      signal: AbortSignal.timeout(10000),
    });
  } catch {
    return res.status(502).json({ error: 'Upstream fetch failed' });
  }

  if (!upstream.ok) {
    return res.status(upstream.status).json({ error: 'Upstream returned error' });
  }

  const contentType = upstream.headers.get('content-type') || 'image/jpeg';

  // Safety: only pass through image content types
  if (!contentType.startsWith('image/')) {
    return res.status(502).json({ error: 'Upstream returned non-image content' });
  }

  const contentLength = upstream.headers.get('content-length');
  if (contentLength && parseInt(contentLength, 10) > MAX_BYTES) {
    return res.status(413).json({ error: 'Image too large' });
  }

  // Read body with size cap
  const buffer = await upstream.arrayBuffer();
  if (buffer.byteLength > MAX_BYTES) {
    return res.status(413).json({ error: 'Image too large' });
  }

  res.setHeader('Content-Type', contentType);
  res.setHeader('Cache-Control', 'public, max-age=86400, stale-while-revalidate=604800');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.status(200).send(Buffer.from(buffer));
}
