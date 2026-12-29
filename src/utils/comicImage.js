/**
 * Provider covers come as 146px WordPress Photon thumbnails, blurry on any
 * high-density screen. Photon resizes on demand, so ask for the width we need.
 */
export const sizedCover = (url, width) => {
  if (!url || !url.includes('i2.wp.com')) return url;
  try {
    const u = new URL(url);
    u.searchParams.delete('resize');
    u.searchParams.set('w', String(width));
    return u.toString();
  } catch {
    return url;
  }
};

/**
 * Sources to try in order. Comic CDNs reject foreign Referers but accept none,
 * so the direct URL works with referrerPolicy="no-referrer". The proxy only
 * helps viewers whose network blocks the CDN.
 */
export const comicImageSources = (url) =>
  !url ? [] : /^https:/.test(url) ? [url, `/api/img-proxy?url=${encodeURIComponent(url)}`] : [url];
