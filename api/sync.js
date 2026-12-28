/**
 * Cloud copy of a logged-in visitor's list, histories and stats.
 *
 *   POST   /api/sync  body = snapshot; answers with the merged snapshot
 *   DELETE /api/sync  erase the cloud copy
 *
 * Merging happens here, so two devices never overwrite each other's items.
 */
import { mergeSnapshots } from '../src/utils/mergeData.js';
import { authConfig, sessionUser } from './_lib/session.js';
import { hasStore, runCommand } from './_lib/store.js';

const MAX_CHARS = 900_000;

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (!['POST', 'DELETE'].includes(req.method)) return res.status(405).json({ error: 'Method not allowed' });
  if (!hasStore()) return res.status(503).json({ error: 'Sync is not configured' });
  const user = sessionUser(req, authConfig());
  if (!user) return res.status(401).json({ error: 'Login required' });

  const key = `sync:${user.id}`;
  try {
    if (req.method === 'DELETE') {
      await runCommand('DEL', key);
      return res.status(200).json({ ok: true });
    }
    const stored = await runCommand('GET', key);
    const merged = mergeSnapshots(stored ? JSON.parse(stored) : {}, req.body);
    const text = JSON.stringify(merged);
    if (text.length > MAX_CHARS) return res.status(413).json({ error: 'Too much data' });
    await runCommand('SET', key, text);
    return res.status(200).json(merged);
  } catch (err) {
    console.error('[sync]', err.message);
    return res.status(502).json({ error: 'Storage unavailable' });
  }
}
