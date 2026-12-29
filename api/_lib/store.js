/**
 * Minimal Upstash Redis client over REST. The Vercel integration sets the
 * KV_* names, a plain Upstash database the UPSTASH_* ones.
 */
const settings = (env) => {
  const url = env.KV_REST_API_URL ?? env.UPSTASH_REDIS_REST_URL;
  const token = env.KV_REST_API_TOKEN ?? env.UPSTASH_REDIS_REST_TOKEN;
  return url && token ? { url, token } : null;
};

export const hasStore = (env = process.env) => settings(env) !== null;

export const runCommand = async (...command) => {
  const { url, token } = settings(process.env);
  const res = await fetch(url, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(command),
    signal: AbortSignal.timeout(8000),
  });
  const body = await res.json().catch(() => null);
  if (!res.ok || !body || body.error) throw new Error(`store ${command[0]}: ${body?.error ?? res.status}`);
  return body.result;
};
