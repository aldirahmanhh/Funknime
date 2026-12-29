/**
 * desustream-page.js, Vercel serverless same-origin proxy for desustream
 * embed pages (server labels odstream / ondesuhd / updesu / odcdn in the episode API).
 *
 * These upstream pages send `frame-ancestors` restricted to otakudesu/desustream,
 * so the browser refuses to render them in an iframe on our domain.
 * This endpoint verifies the source answers first and renders a clean, dark,
 * native HTML5 player with a stall watchdog, or re-serves the upstream page
 * without blocking headers as a fallback.
 *
 * Usage: GET /api/desustream-page?url=<encoded-desustream-embed-url>
 */

import { firstParam, matchesHost, readCapped, safeFetch } from './_lib/safeFetch.js';

const ALLOWED_HOSTS = ['desustream.com', 'desustream.net', 'desustream.info', 'desustream.me'];
const isAllowed = (url) => matchesHost(url.hostname, ALLOWED_HOSTS);

// This endpoint serves third-party HTML from our own domain. The CSP
// `sandbox` directive gives the document an opaque origin, so its scripts can
// never read our localStorage, cookies or parent DOM. This holds even when the
// URL is opened directly. Never add allow-same-origin here.
const PAGE_CSP = [
  'sandbox allow-scripts',
  "default-src 'none'",
  "script-src https: blob: 'unsafe-inline' 'unsafe-eval'",
  "style-src https: 'unsafe-inline'",
  'img-src https: data: blob:',
  'media-src https: data: blob:',
  "connect-src 'self' https:",
  'font-src https: data:',
  'worker-src blob:',
  'frame-src https:',
  "frame-ancestors 'self'",
  "base-uri 'none'",
  "form-action 'none'",
].join('; ');

const sendHtml = (res, html) => {
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Content-Security-Policy', PAGE_CSP);
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  return res.status(200).send(html);
};

const FETCH_TIMEOUT_MS = 9000;
const MAX_BODY_BYTES = 2 * 1024 * 1024;

// Server-side reachability probe: asks for one byte, never downloads video bytes
// through the function. Keeps the proxy response fast on serverless.
const PROBE_TIMEOUT_MS = 4000;
const PROBE_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';

const logError = (...args) => console.error('[desustream-page]', ...args);

const unescapeHtml = (str) =>
  String(str || '')
    .replace(/&amp;/g, '&')
    .replace(/&#38;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");

const getBaseDir = (pageUrl) => {
  try {
    return new URL('.', pageUrl).toString();
  } catch {
    // Malformed page URL: no directory to resolve against, assets stay unmodified.
    return '';
  }
};

// Ordered by reliability: a real media file in the playerjs config first, then
// any playerjs file, odcdn's lazy `videoURL`, and plain <source>/<video> tags.
const VIDEO_URL_PATTERNS = [
  /file\s*:\s*["'](https?:\/\/[^"'\s<>]+\.(?:mp4|m3u8)(?:\?[^"'\s<>]*)?)["']/i,
  /file\s*:\s*["'](https?:\/\/[^"'\s<>]+)["']/i,
  /videoURL\s*=\s*["'](https?:\/\/[^"'\s<>]+)["']/i,
  /<source[^>]+src=["'](https?:\/\/[^"'\s<>]+)["']/i,
  /<video[^>]+src=["'](https?:\/\/[^"'\s<>]+)["']/i,
];

const extractDirectVideoUrl = (html) => {
  for (const pattern of VIDEO_URL_PATTERNS) {
    const found = html.match(pattern)?.[1];
    if (found && !found.includes('playerjs.js')) return unescapeHtml(found);
  }
  return null;
};

// Dead upstream sources: episode IDs that decode to nothing produce pages
// with an empty file (odcdn serves a bare `https://cdn.odcloud.net/` root
// which 404s, arcg serves `https://archive.org/download/.mp4` with no
// filename). Detect them so the player shows a dead-source notice instead
// of buffering forever on an empty <video>.
const isDeadVideoUrl = (url) => {
  if (!url || typeof url !== 'string') return true;
  const s = url.trim();
  if (s === '' || s.endsWith('token=')) return true;
  try {
    const u = new URL(s);
    // Scraped from third-party HTML: only probe public https hosts.
    if (u.protocol !== 'https:' || !/\.[a-z]{2,}$/i.test(u.hostname)) return true;
    const path = u.pathname.replace(/\/+$/, '');
    if (path === '' || path === '/download/.mp4') return true;
    if ((u.hostname === 'cdn.odcloud.net' || u.hostname.endsWith('.odcloud.net')) && path === '') return true;
    if (/archive\.org\/download\/\.mp4$/i.test(s)) return true;
  } catch {
    return true;
  }
  return false;
};

// Dead-source notice: same-origin page that tells the parent player (via
// postMessage) to auto-advance to the next server, and shows a friendly
// message in case the user stays on this server.
// `blocked` means the host refused this proxy, so its other servers will too.
const renderDeadSourceHtml = (blocked = false) =>
  `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Sumber mati</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    html, body {
      width: 100%; height: 100%; background: #000; color: #a1a1aa;
      display: flex; align-items: center; justify-content: center;
      font: 14px/1.6 system-ui, sans-serif; text-align: center; padding: 24px;
    }
  </style>
</head>
<body>
  <p>Sumber video ini mati di upstream.<br>Beralih ke server lain…</p>
  <script>
    (function() {
      var sent = false;
      var signal = function() {
        if (sent) return; sent = true;
        try { window.parent.postMessage({ type: 'funknime:dead-source', blocked: ${blocked} }, window.location.origin); } catch (e) {}
      };
      signal();
      setTimeout(signal, 1500);
    })();
  </script>
</body>
</html>`;

// Lets the watch page seek and pause this player, and forwards its shortcuts
// while the focus is in here. Only the embedding page is obeyed.
const REMOTE_CONTROL = `function remoteControl(getVideo) {
  addEventListener('message', function (e) {
    var v = getVideo(), cmd = e.data;
    if (e.source !== parent || !v || !cmd || cmd.type !== 'funknime:command') return;
    if (cmd.action === 'seek' && isFinite(cmd.by)) {
      v.currentTime = Math.max(0, Math.min(v.currentTime + cmd.by, v.duration || Infinity));
    } else if (cmd.action === 'toggle') {
      if (v.paused) v.play().catch(function () {}); else v.pause();
    }
  });
  addEventListener('keydown', function (e) {
    if (e.ctrlKey || e.metaKey || e.altKey || !/^[npto]$/i.test(e.key)) return;
    parent.postMessage({ type: 'funknime:key', key: e.key }, location.origin);
  });
}`;

const renderVideoPlayerHtml = (videoUrl) => {
  const safeUrl = videoUrl.replace(/"/g, '&quot;');
  return `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Stream Player</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    html, body {
      width: 100%;
      height: 100%;
      background: #000000 !important;
      color: #ffffff;
      overflow: hidden;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    video {
      width: 100%;
      height: 100%;
      max-height: 100vh;
      object-fit: contain;
      background: #000000;
      outline: none;
    }
    #boot {
      position: absolute;
      inset: 0;
      display: flex;
      flex-direction: column;
      gap: 12px;
      align-items: center;
      justify-content: center;
      background: #000000;
      color: #a1a1aa;
      font: 14px/1.5 system-ui, sans-serif;
      pointer-events: none;
      z-index: 5;
    }
    #boot .spin {
      width: 34px;
      height: 34px;
      border-radius: 50%;
      border: 3px solid #3f3f46;
      border-top-color: #8b5cf6;
      animation: spin 0.9s linear infinite;
    }
    @keyframes spin { to { transform: rotate(360deg); } }
    #bigplay {
      position: absolute;
      inset: 0;
      margin: auto;
      width: 76px;
      height: 76px;
      border-radius: 50%;
      border: none;
      background: #8b5cf6;
      color: #fff;
      cursor: pointer;
      display: none;
      align-items: center;
      justify-content: center;
      z-index: 6;
    }
    #bigplay:hover { background: #7c3aed; }
    #bigplay svg { width: 30px; height: 30px; fill: #fff; }
    #unmute {
      position: absolute;
      left: 12px;
      bottom: 12px;
      border: 1px solid #3f3f46;
      border-radius: 999px;
      background: rgba(0,0,0,0.75);
      color: #fff;
      font: 13px/1 system-ui, sans-serif;
      padding: 9px 14px;
      cursor: pointer;
      display: none;
      z-index: 6;
    }
  </style>
</head>
<body>
  <video id="player" controls playsinline preload="auto" src="${safeUrl}">
    <source src="${safeUrl}" type="video/mp4">
  </video>
  <div id="boot"><div class="spin"></div><p>Memuat video...</p></div>
  <button id="bigplay" aria-label="Putar video"><svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg></button>
  <button id="unmute">Aktifkan suara</button>
  <script>
    ${REMOTE_CONTROL}
    (function() {
      var v = document.getElementById('player');
      var boot = document.getElementById('boot');
      var big = document.getElementById('bigplay');
      var unb = document.getElementById('unmute');
      if (!v) return;
      var params = new URLSearchParams(window.location.search);
      var startAt = Number(params.get('t')) || 0;
      var tell = function(type, extra) {
        var msg = { type: type };
        for (var k in extra) msg[k] = extra[k];
        try { window.parent.postMessage(msg, window.location.origin); } catch (e) {}
      };
      var lastReport = 0;
      var report = function(force) {
        var now = Date.now();
        if (!force && now - lastReport < 5000) return;
        if (!(v.currentTime > 5)) return;
        lastReport = now;
        tell('funknime:progress', { time: v.currentTime, duration: v.duration || 0 });
      };
      var gotMeta = false;
      var everPlayed = false;
      var finished = false;
      var hideBoot = function() { if (boot) boot.style.display = 'none'; };
      var showBig = function(on) { if (big) big.style.display = on ? 'flex' : 'none'; };
      var showUnb = function(on) { if (unb) unb.style.display = on ? 'block' : 'none'; };
      var signalDead = function() {
        if (finished) return;
        finished = true;
        showBig(false);
        showUnb(false);
        tell('funknime:dead-source');
        setTimeout(function() { tell('funknime:dead-source'); }, 1500);
        if (boot) {
          boot.innerHTML = '<p>Sumber video mati. Beralih ke server lain…</p>';
          boot.style.display = 'flex';
        }
      };
      // First error on a fresh page: the signed URL likely expired, reload
      // once via raw=1 for a freshly scraped URL. Errors after that (or on
      // the raw page itself) mean a dead source: auto-advance instead.
      var goRawOrDead = function() {
        if (finished) return;
        if (params.get('raw') !== '1') {
          params.set('raw', '1');
          window.location.replace(window.location.pathname + '?' + params.toString());
        } else {
          signalDead();
        }
      };
      // Any play attempt that never reaches 'playing' within 10s is a dead
      // source even when no error fires (stall, locked URL). Cleared on
      // the first real playback.
      var interactWd = null;
      var armInteractWd = function() {
        if (everPlayed || finished) return;
        if (interactWd) return;
        interactWd = setTimeout(function() {
          if (!everPlayed && !finished) signalDead();
        }, 10000);
      };
      // Autoplay with sound is blocked without a user gesture: try with
      // sound first, fall back to muted, then to the big play button.
      var tryAuto = function() {
        try {
          var p = v.play();
          if (p && p.catch) {
            p.catch(function() {
              v.muted = true;
              try {
                var p2 = v.play();
                if (p2 && p2.catch) p2.catch(function() { showBig(true); });
              } catch (e) { showBig(true); }
            });
          }
        } catch (e) { showBig(true); }
      };
      var mainWd = setTimeout(function() {
        if (finished || everPlayed) return;
        if (!gotMeta) {
          // Not even metadata: unreachable/dead URL, don't sit grey forever.
          signalDead();
        } else {
          // Metadata is here, playback just waits for a tap (autoplay was
          // blocked). Offer a clear play button instead of a grey frame.
          showBig(true);
        }
      }, 15000);
      var ready = function() {
        gotMeta = true;
        hideBoot();
      };
      v.addEventListener('canplay', ready);
      v.addEventListener('loadedmetadata', ready);
      remoteControl(function() { return v; });
      v.addEventListener('loadedmetadata', function() {
        tell('funknime:ready');
        if (startAt > 5 && !(startAt > v.duration - 10)) v.currentTime = startAt;
      });
      v.addEventListener('timeupdate', function() { report(false); });
      v.addEventListener('pause', function() { report(true); });
      v.addEventListener('ended', function() { report(true); tell('funknime:ended'); });
      v.addEventListener('playing', function() {
        everPlayed = true;
        hideBoot();
        showBig(false);
        if (interactWd) { clearTimeout(interactWd); interactWd = null; }
        clearTimeout(mainWd);
        if (v.muted) showUnb(true);
      });
      v.addEventListener('play', armInteractWd);
      v.addEventListener('error', goRawOrDead);
      big.addEventListener('click', function() {
        showBig(false);
        v.muted = false;
        try {
          var p = v.play();
          if (p && p.catch) {
            p.catch(function() {
              v.muted = true;
              try { v.play().catch(function() {}); } catch (e) {}
            });
          }
        } catch (e) {}
        armInteractWd();
      });
      unb.addEventListener('click', function() {
        v.muted = false;
        showUnb(false);
        try { v.play().catch(function() {}); } catch (e) {}
      });
      v.addEventListener('volumechange', function() { if (!v.muted) showUnb(false); });
      tryAuto();
    })();
  </script>
</body>
</html>`;
};

// The proxied page refreshes its video via fetch(`?mode=json&_=...`).
// A <base> tag or anchor-parsing cannot be trusted here (base hijacks
// relative resolution, CORS blocks cross-origin refresh), so the shim
// rewrites ANY request containing `mode=json` to this same-origin endpoint
// with the embed url pre-attached. Covers fetch and XHR.
const fetchShim = (embedUrl) => {
  const proxyBase = `/api/desustream-page?url=${encodeURIComponent(embedUrl)}`;
  return (
    `<script>(function(){` +
    // Storage and cookies throw in a sandboxed document; upstream players
    // expect them to exist, so give them inert in-memory versions.
    `var mem=function(){var m={};return{getItem:function(k){return k in m?m[k]:null;},setItem:function(k,v){m[k]=String(v);},removeItem:function(k){delete m[k];},clear:function(){m={};}};};` +
    `['localStorage','sessionStorage'].forEach(function(n){try{Object.defineProperty(window,n,{value:mem()});}catch(e){}});` +
    `try{Object.defineProperty(document,'cookie',{get:function(){return'';},set:function(){}});}catch(e){}` +
    `var PB=${JSON.stringify(proxyBase)};` +
    `function fix(u){if(typeof u==='string'&&u.indexOf('mode=json')!==-1){` +
    `var q=u.indexOf('?');var qs=q!==-1?u.slice(q+1):'mode=json';` +
    `return PB+'&'+qs;}` +
    `return u;}` +
    `var f=window.fetch;window.fetch=function(u,o){return f.call(this,fix(u),o);};` +
    `var X=window.XMLHttpRequest;` +
    `if(X){var open=X.prototype.open;X.prototype.open=function(m,u){arguments[1]=fix(u);return open.apply(this,arguments);};}` +
    `})();</script>`
  );
};

const absolutizeAssets = (html, baseDir) => {
  if (!baseDir) return html;
  // Match src="..." or src='...' and href="..." or href='...'
  return html.replace(
    /(\ssrc=|\shref=)(['"])(?!https?:\/\/|data:|blob:|#|\/api\/)([^'"]+)\2/gi,
    (m, attr, quote, rel) => {
      try {
        return `${attr}${quote}${new URL(rel, baseDir).toString()}${quote}`;
      } catch {
        // Invalid relative path: keep original attribute.
        return m;
      }
    },
  );
};

// The upstream page knows nothing about our player protocol. Media events do
// not bubble but can be captured, which covers any player built on <video>.
const DEAD_GRACE_MS = 6000;
const mediaBridge = `<script>${REMOTE_CONTROL}
(function(){
  var startAt = Number(new URLSearchParams(location.search).get('t')) || 0;
  var last = 0, started = false, timer = null, video = null;
  remoteControl(function () { return video; });
  function tell(type, v) {
    parent.postMessage({ type: type, time: v ? v.currentTime : 0, duration: v ? v.duration || 0 : 0 }, location.origin);
  }
  function on(name, fn) {
    document.addEventListener(name, function (e) { fn(e.target); }, true);
  }
  function progress(v) { if (v.currentTime > 5) { last = Date.now(); tell('funknime:progress', v); } }
  on('loadedmetadata', function (v) {
    started = true;
    video = v;
    tell('funknime:ready');
    if (startAt > 5 && startAt < v.duration - 10) v.currentTime = startAt;
    startAt = 0;
  });
  on('timeupdate', function (v) { if (Date.now() - last > 5000) progress(v); });
  on('pause', progress);
  on('ended', function (v) { progress(v); tell('funknime:ended', v); });
  // The page may still refresh its own URL after an error, so wait first.
  on('error', function (el) {
    if (started || timer || !/^(VIDEO|SOURCE)$/.test(el.tagName)) return;
    timer = setTimeout(function () { timer = null; if (!started) tell('funknime:dead-source'); }, ${DEAD_GRACE_MS});
  });
})();</script>`;

const injectFallbacks = (html, embedUrl) => {
  const shim = fetchShim(embedUrl);
  // No <base> tag: it hijacks the page's own relative fetch(`?mode=json`)
  // resolution. Relative assets are already absolutized by
  // absolutizeAssets, and the shim rewrites refresh calls absolutely.
  const darkStyle =
    '<style>html,body{background-color:#000000!important;color:#ffffff!important;margin:0!important;padding:0!important;width:100%!important;height:100%!important;overflow:hidden!important;}#playerjs,.video-container,video{background-color:#000000!important;}body>video{width:100%;height:100%;}</style>';
  const injections = `${darkStyle}${mediaBridge}${shim}`;

  if (/<head[^>]*>/i.test(html)) {
    return html.replace(/<head[^>]*>/i, (m) => `${m}${injections}`);
  }
  return `${injections}${html}`;
};

/** { status, body }: `body` is null on failure, `status` 0 when there was no answer. */
async function fetchUpstream(url, referer) {
  try {
    const res = await safeFetch(new URL(url), {
      isAllowed,
      timeoutMs: FETCH_TIMEOUT_MS,
      headers: { 'User-Agent': PROBE_UA, Accept: 'text/html,application/json,*/*;q=0.8', Referer: referer },
    });
    if (!res.ok) {
      await res.body?.cancel();
      return { status: res.status, body: null };
    }
    return { status: res.status, body: (await readCapped(res, MAX_BODY_BYTES))?.toString('utf8') ?? null };
  } catch {
    // Network error, timeout or blocked redirect.
    return { status: 0, body: null };
  }
}

// A dead/slow video source (expired or IP-locked googlevideo URL, stalled
// archive.org file) would buffer forever in <video> because stalls never fire
// `error`. This one-byte check keeps dead sources on the upstream player
// fallback instead. Returns true when the source answers 200/206.
async function probeVideoSource(videoUrl, referer) {
  try {
    // Ranged GET, not HEAD: IP-locked googlevideo URLs can accept HEAD and
    // still refuse the actual read.
    const range = await fetch(videoUrl, {
      headers: { 'User-Agent': PROBE_UA, Referer: referer, Range: 'bytes=0-0' },
      signal: AbortSignal.timeout(PROBE_TIMEOUT_MS),
      redirect: 'follow',
    });
    // A host that ignores Range would stream the whole file: never read it.
    await range.body?.cancel();
    return range.status === 200 || range.status === 206;
  } catch {
    /* Timeout/network error means unusable source; caller serves upstream fallback. */
    return false;
  }
}

export default async function handler(req, res) {
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' });

  let parsed;
  try {
    parsed = new URL(firstParam(req.query?.url));
  } catch {
    return res.status(400).json({ error: 'Invalid url parameter' });
  }
  if (parsed.protocol !== 'https:') return res.status(400).json({ error: 'Only https URLs allowed' });
  if (!isAllowed(parsed)) {
    logError('Blocked hostname:', parsed.hostname);
    return res.status(403).json({ error: 'Host not allowed' });
  }

  const embedUrl = parsed.toString();

  // The proxied page's own video refresh (?mode=json) flows back here.
  if (req.query?.mode === 'json') {
    const upstream = new URL(embedUrl);
    upstream.searchParams.set('mode', 'json');
    upstream.searchParams.set('_', firstParam(req.query._) || String(Date.now()));
    const { body } = await fetchUpstream(upstream, embedUrl);
    if (body == null) return res.status(502).json({ error: 'Upstream fetch failed' });
    res.setHeader('Content-Type', 'application/json');
    // The sandboxed page has an opaque origin, so this read is cross-origin.
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    return res.status(200).send(body);
  }

  const { status, body: html } = await fetchUpstream(embedUrl, 'https://otakudesu.blog/');
  if (html == null) {
    // The visitor sees this answer inside the player: it must be a page that
    // makes the watch page move on, not an error body.
    logError('Upstream refused:', parsed.hostname, status);
    res.setHeader('X-Upstream-Status', String(status));
    return sendHtml(res, renderDeadSourceHtml(status !== 404));
  }

  // Direct video (odcloud/googlevideo/archive MP4) plays instantly without heavy
  // third-party player JS. The URL plays from the viewer's browser, but a
  // dead/slow source would buffer forever, so verify it answers first. HLS
  // (.m3u8) always uses the upstream player: plain <video> cannot play it.
  const isRawRequested = req.query?.raw === '1' || req.query?.raw === 'true';
  const directVideoUrl = !isRawRequested ? extractDirectVideoUrl(html) : null;
  // Known-dead upstream placeholders (odcdn bare root, arcg empty file):
  // skip probing and serve the dead-source notice so the player
  // auto-advances instead of spinning forever.
  if (directVideoUrl && isDeadVideoUrl(directVideoUrl)) {
    logError('Dead upstream source for:', embedUrl.slice(0, 80));
    return sendHtml(res, renderDeadSourceHtml());
  }
  // playerjs/odcdn pages with no usable file at all (empty file:"" or the
  // bare archive.org placeholder the extractor missed): same dead path.
  if (
    !directVideoUrl &&
    (/archive\.org\/download\/\.mp4/i.test(html) ||
      /cdn\.odcloud\.net\/["']/i.test(html) ||
      /file\s*:\s*["']\s*["']/i.test(html))
  ) {
    logError('Empty upstream file for:', embedUrl.slice(0, 80));
    return sendHtml(res, renderDeadSourceHtml());
  }
  const playableDirect =
    directVideoUrl &&
    !/\.m3u8($|[?#])/i.test(directVideoUrl) &&
    (await probeVideoSource(directVideoUrl, embedUrl));
  if (playableDirect) {
    return sendHtml(res, renderVideoPlayerHtml(directVideoUrl));
  }

  // 2. Fallback: proxied upstream page with absolutized assets and cinema dark styles.
  const baseDir = getBaseDir(embedUrl);
  const page = injectFallbacks(absolutizeAssets(html, baseDir), embedUrl);

  return sendHtml(res, page);
}
