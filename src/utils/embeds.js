/**
 * Providers hand out embed pages far more often than video files. Only real
 * files may go to <video>; everything else is an iframe.
 */
const PROXY_PATH = '/api/desustream-page';

// These hosts limit `frame-ancestors` to their own domains, so their pages play
// through our same-origin proxy.
const BLOCKED_HOSTS = ['desustream.com', 'desustream.net', 'desustream.info', 'desustream.me'];
const isBlocked = (url) => {
  try {
    const host = new URL(url).hostname.toLowerCase();
    return BLOCKED_HOSTS.some((h) => host === h || host.endsWith(`.${h}`));
  } catch {
    return false;
  }
};

/** Hosts whose pages may not be framed at all: never offered as a server. */
export const refusesEmbedding = (url) => /^https?:\/\/(www\.)?pixeldrain\.com\//i.test(url);

export const isProxied = (url) => url.startsWith(PROXY_PATH);

/** Labels of Otakudesu servers on those hosts. Their URL costs a request to learn. */
const PROXIED_LABEL = /desu|^odstream|^odcdn|^arcg/i;
export const isProxiedServer = ({ url, title }) => (url ? isBlocked(url) : PROXIED_LABEL.test(title));

/**
 * What to try after `server`, best first: the rest of its quality, the other
 * qualities, then the servers before it. Items: { server, quality }.
 */
export const fallbackServers = (qualities, qualityTitle, server) => {
  const inQuality = (q) => q.servers.map((s) => ({ server: s, quality: q.title }));
  const same = qualities.filter((q) => q.title === qualityTitle).flatMap(inQuality);
  const others = qualities.filter((q) => q.title !== qualityTitle).flatMap(inQuality);
  const at = same.findIndex((c) => c.server === server);
  return [...same.slice(at + 1), ...others, ...same.slice(0, Math.max(at, 0))];
};

export const isVideoFile = (url) =>
  url.startsWith('blob:') || (!isProxied(url) && /\.(mp4|m3u8|webm|mkv|ogv|mov)$/i.test(url.split(/[?#]/)[0]));

/** URL our player can open for a provider URL, resuming at `startAt` seconds. */
export const playableUrl = (url, startAt = 0) => {
  if (isBlocked(url)) {
    return `${PROXY_PATH}?url=${encodeURIComponent(url)}${startAt > 5 ? `&t=${Math.floor(startAt)}` : ''}`;
  }
  const youtube = url.match(/(?:youtube\.com\/.*[?&]v=|youtu\.be\/)([\w-]+)/)?.[1];
  if (youtube) return `https://www.youtube.com/embed/${youtube}`;
  const drive = url.match(/drive\.google\.com\/file\/d\/([^/?#]+)/)?.[1];
  if (drive) return `https://drive.google.com/file/d/${drive}/preview`;
  return url;
};
