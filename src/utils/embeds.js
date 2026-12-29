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

export const isProxied = (url) => url.startsWith(PROXY_PATH);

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
