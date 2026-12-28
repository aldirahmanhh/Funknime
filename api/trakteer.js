const SUPPORTS_URL = 'https://api.trakteer.id/v1/public/supports';

const ALLOWED_ORIGINS = new Set([
  'https://www.mrfunk.my.id',
  'https://mrfunk.my.id',
]);
if (process.env.NODE_ENV !== 'production') {
  ALLOWED_ORIGINS.add('http://localhost:5173');
  ALLOWED_ORIGINS.add('http://localhost:4173');
}

const setCorsHeaders = (req, res) => {
  const { origin } = req.headers;
  if (origin && ALLOWED_ORIGINS.has(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
  }
  res.setHeader('Vary', 'Origin');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
};

const clampInt = (value, fallback, min, max) =>
  Math.min(Math.max(parseInt(value, 10) || fallback, min), max);

/** Recent supporters: GET /api/trakteer?action=supports&limit=10&page=1 */
export default async function handler(req, res) {
  setCorsHeaders(req, res);
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' });

  const key = process.env.TRAKTEER_API_KEY;
  if (!key) return res.status(500).json({ error: 'Service misconfigured' });
  if ((req.query.action ?? 'supports') !== 'supports') {
    return res.status(400).json({ error: 'Invalid action' });
  }

  const limit = clampInt(req.query.limit, 10, 1, 50);
  const page = clampInt(req.query.page, 1, 1, 1000);

  try {
    const upstream = await fetch(`${SUPPORTS_URL}?limit=${limit}&page=${page}`, {
      headers: { Accept: 'application/json', 'X-Requested-With': 'XMLHttpRequest', key },
      signal: AbortSignal.timeout(8000),
    });
    if (!upstream.ok) return res.status(502).json({ error: 'Upstream error' });
    const data = await upstream.json();
    // Same list for every visitor: let the CDN absorb the traffic.
    res.setHeader('Cache-Control', 'public, max-age=60, s-maxage=300, stale-while-revalidate=3600');
    return res.status(200).json(data);
  } catch {
    // Don't leak internal error details to client
    return res.status(502).json({ error: 'Upstream error' });
  }
}
