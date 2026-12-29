/**
 * img-proxy.js — Vercel serverless image proxy for comic assets.
 *
 * Fallback path only. Comic CDNs reject foreign Referers, but the client loads
 * them directly with referrerPolicy="no-referrer"; this proxy covers viewers
 * whose network blocks the CDN itself.
 *
 * Usage: GET /api/img-proxy?url=<encoded-image-url>
 */
import { BlockedUrlError, firstParam, matchesHost, readCapped, safeFetch } from './_lib/safeFetch.js';

const ALLOWED_HOSTS = [
  // BacaKomik (current provider): site + chapter image CDN
  'bacakomik.cx',
  'bacakomik.my',
  'amatipolanyatirudesainnya.lol',
  // Previous providers, still referenced by saved histories and bookmarks
  'storage.westmanga.blog',
  'komikstation.org',
  'img.klikcdn.com',
  'komiku.org',
];

// i2.wp.com (WordPress Photon) proxies any site via its path, so only the
// BacaKomik source is accepted, matched as a complete path segment.
const PHOTON_PATH = /^\/bacakomik\.(cx|my)\//;

const isAllowed = (url) =>
  url.hostname === 'i2.wp.com' ? PHOTON_PATH.test(url.pathname) : matchesHost(url.hostname, ALLOWED_HOSTS);

// Raster formats only: an SVG served from our origin could run scripts.
const RASTER_TYPE = /^image\/(jpeg|png|webp|avif|gif)\b/i;

// Vercel rejects function responses above 4.5 MB.
const MAX_BYTES = 4 * 1024 * 1024;

export default async function handler(req, res) {
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' });

  let url;
  try {
    url = new URL(firstParam(req.query.url));
  } catch {
    return res.status(400).json({ error: 'Invalid url parameter' });
  }

  try {
    const upstream = await safeFetch(url, {
      isAllowed,
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        Accept: 'image/avif,image/webp,image/*;q=0.8',
      },
    });
    if (!upstream.ok) return res.status(502).json({ error: 'Upstream returned error' });

    const contentType = upstream.headers.get('content-type') ?? '';
    if (!RASTER_TYPE.test(contentType)) {
      return res.status(502).json({ error: 'Upstream returned an unsupported type' });
    }
    const body = await readCapped(upstream, MAX_BYTES);
    if (!body) return res.status(413).json({ error: 'Image too large' });

    res.setHeader('Content-Type', contentType);
    res.setHeader('Cache-Control', 'public, max-age=86400, s-maxage=604800, stale-while-revalidate=604800');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    return res.status(200).send(body);
  } catch (err) {
    if (err instanceof BlockedUrlError) {
      console.error('[img-proxy] Blocked:', err.message);
      return res.status(403).json({ error: 'Host not allowed' });
    }
    return res.status(502).json({ error: 'Upstream fetch failed' });
  }
}
