# AGENTS.md

Operational notes for OpenCode sessions on this repo.

## Stack & layout (the parts that bite)

- React 19 + Vite 8 SPA (no SSR, no TypeScript). All `.jsx`.
- React Router v7 routes live in `src/App.jsx`. Every route except `Home` is
  `React.lazy()` — Home is the LCP route on purpose. `@videojs/react` (the
  biggest dep) only enters the graph via the lazy `Watch` route and its own
  `videojs` manual chunk — keep it that way.
- Setting `VITE_MAINTENANCE_MODE=true` short-circuits the whole app into
  `MaintenancePage` before any route renders. `.env*` files are gitignored.
- Vite 8 ships **Rolldown**, not Rollup. Two consequences:
  - `manualChunks` MUST be the function form. The object form silently fails
    with "Invalid output options" then crashes at runtime.
  - Don't set `build.minify: 'esbuild'` — esbuild is no longer bundled with
    Vite 8. Default minifier is fine, just leave `minify` unset.
- The dev server runs auth, sync, img-proxy and desustream-page from the local
  `api/` source with `.env*` loaded; `/api/trakteer` proxies to production
  because it needs the server-side key. A new handler must be added to
  `findHandler` in `vite.config.js`.
- PWA: `public/sw.js` is hand-written. **Bump `CACHE_VERSION` on every
  release** that ships changes to cached assets, otherwise users keep stale
  JS/CSS until they manually clear cache. `/api/*`, `/sitemap.xml`, and
  `/robots.txt` are explicitly bypassed in the SW — keep it that way.
- Hosting: Vercel. Routing rules + security headers (CSP, X-Frame-Options,
  HSTS, Permissions-Policy) all live in `vercel.json`. SPA fallback rewrites
  every non-asset path to `/index.html`; `public/_redirects` is vestigial —
  edit `vercel.json`, not `_redirects`. Note the CSP `connect-src` allowlist
  (`self`, sankavollerei.web.id, api.trakteer.id): a new external API host
  must also be added there or requests fail on prod only.

## Repo entrypoints

- `DESIGN.md` — the design system contract. Every visual decision (colors,
  type, spacing, components, motion) must trace to tokens defined there.
  Read it before any UI work; add missing tokens to DESIGN.md first, then use
  them. The current identity ("Bioskop"): one near-black theme, poster art as
  the only colour, extra-condensed display type, a single functional violet
  accent. Decorative gradients/glows and emoji-as-icon are banned — use
  `src/components/Icon.jsx` (inline SVG set, no dependency).
- `src/index.css` — the only global stylesheet: tokens, reset, primitives
  (`.btn`, `.card`, `.filter-tab`, `.section-*`, states). Everything else is a
  `.css` file next to its component, imported by that component. Don't add
  override layers.
- `src/navigation.js` — the site map used by header, phone menu and footer.
- `src/services/details.js` / `episodes.js` — the anime provider list, detail
  fallback, one episode model for all providers, provider switching. `Watch.jsx`
  only renders; keep provider quirks out of it. Animekompi is the only source
  with both anime and donghua, so it is the fallback for donghua. Everything
  opened through it is stored as anime. Its Pixeldrain mirrors are dropped:
  that host refuses to be framed.
- `src/services/http.js` — the only fetch layer: two-layer cache (memory +
  localStorage under `fnk_cache_` keys), in-flight dedupe, global rate limiter
  (20 req/min, 25 for `{ priority: true }`, 10 for `{ background: true }`),
  counted across tabs and reloads. A 429 stops every request for 90 seconds;
  never retry one. Upstream reports failures inside HTTP 200 bodies
  (`success: false`); those throw `APIError` and are never cached. Expired list
  data is served while a source is down, streams are not.
- `src/services/api.js` — endpoints and response normalizers. Comic list
  methods return `{ items, hasMore }`. Pass `{ priority: true }` for
  episode/server/chapter calls and `{ signal }` to support cancellation.
- `src/utils/storage.js` — every write of visitor data goes through
  `writeJSON`; that is what re-renders `useUserData(read)` and triggers account
  sync. Never call `localStorage.setItem` for user data directly. Deleting an
  item must also call `markRemoved`, or sync brings it back.
- `src/utils/myList.js` — the list with statuses. It reuses the old
  `mrfunk_bookmarks_*` keys. `latest > seen` is the "episode baru" mark, fed by
  `src/services/newEpisodes.js` (at most one check per 10 minutes).
- `src/utils/watchHistory.js`, `komikHistory.js` — progress stores built by
  `historyFactory.js`, capped at 100. Migrates `funknime_watch_history`.
- `src/utils/mergeData.js` — validates and merges snapshots. Shared by backup
  files and `/api/sync`, so it must stay free of browser and Node APIs.
- `src/services/posters.js` — `recoverPoster(kind, id)` finds a new poster for
  history entries whose own is missing or dead (providers change domains).
  Covers "Daftar Saya" too. Triggered by `onMissing` of `Poster.jsx`. Donghua is
  excluded: `anichin.moe` answers 403 to everyone, so its art only comes from
  `donghuaPosters.json`.
- `src/utils/animeUtils.js` — `normalizeKey` + `mergeProviderLists` (exported
  alias `mergeAnimeLists`, which components import). Use these when merging
  Otakudesu + Samehadaku results. Do not re-implement inline (it used to be
  duplicated 5 times).
- `api/trakteer.js` — Vercel serverless proxy for the Trakteer public API.
  Reads `TRAKTEER_API_KEY` from env. CORS is restricted to mrfunk.my.id
  (with localhost added in non-prod). Keep input validation in place.
- `api/_lib/safeFetch.js` — shared by both proxies: checks the host allowlist
  on every redirect hop and caps body size. Never fetch a user-supplied URL
  without it.
- desustream answers a home connection but failed for the live Vercel proxy,
  so "works on localhost" proves nothing for the `ondesu*`/`od*` servers. The
  proxy then sends a `dead-source` page (`blocked: true`, status in
  `X-Upstream-Status`) and `Watch` moves on to servers that need no proxy.
- `api/desustream-page.js` — re-serves third-party player HTML from our domain.
  Its CSP `sandbox allow-scripts` keeps that HTML in an opaque origin; adding
  `allow-same-origin` would hand it our users' storage. It talks to `Watch`
  through `funknime:*` postMessages.
- `src/data/donghuaPosters.json` — donghua slug → AniList cover file, or a full
  `https://` URL (Bangumi and others) where AniList has none. The provider's
  image host (anichin.moe) answers 403 to every other site. `npm run posters`
  adds new titles (~5–15 minutes); hand-corrected entries survive a rerun.
  Titles without a cover show a placeholder carrying their name.
- `src/utils/seo.js` + `RouteEffects` — per-route title/description/canonical.
  Detail pages override through `usePageMeta`. New routes need an entry.
- `api/auth/[action].js` — Discord login. The session is a signed cookie, no
  database. Off (and hidden in the UI) until `DISCORD_CLIENT_ID`,
  `DISCORD_CLIENT_SECRET` and `AUTH_SECRET` (32+ characters) are set.
- `api/sync.js` — cloud copy per account in Upstash Redis
  (`KV_REST_API_URL`/`_TOKEN` or `UPSTASH_REDIS_REST_URL`/`_TOKEN`). Optional.
- `api/desustream-page.js` — sandboxed proxy player with an opaque origin.
  Talks to `Watch.jsx` through `funknime:*` messages in both directions. Never
  add `allow-same-origin`.
- `api/img-proxy.js` — serverless image proxy (`/api/img-proxy?url=…`) that
  fetches hotlink-protected comic images without a Referer header (response
  headers override `<img referrerPolicy>`). Its host allowlist must be updated
  when a comic provider changes image CDNs.

## External services

- Anime/donghua data: `https://www.sankavollerei.web.id/anime`; komik lives
  under `/comic/bacakomik` on the same domain. Westmanga is blocked upstream
  (403 since 2026-12); `npm run check:api` shows which endpoints still answer.
  Do not probe guessed paths, the upstream bans IPs for it.
  Genre filter takes numeric ids (`/genre/:id`); slugs resolve via `/genres`.
  Chapter lists + reader images are newest-first; nav derives from the list.
  **Hard limit: 30 requests/minute per IP, and three violations mean a permanent
  ban.** This covers manual tests too: never run scripts, browser checks and curl
  loops against it in parallel, and prefer mocked answers.
- Trakteer: `https://api.trakteer.id/v1/public`. Never call directly from
  the client — go through `/api/trakteer`. The API key must stay server-side.
- Live site: `https://www.mrfunk.my.id` (canonical www host; non-www 307s).

## Commands

- `npm run dev` — Vite dev server.
- `npm run build` — production build. **Run before claiming done.**
- `npm run lint` — ESLint flat config (`eslint.config.js`) with scoped
  environments: `api/**` gets Node globals, `public/sw.js` gets
  service-worker globals, `src/**` gets browser globals. Custom rule:
  `no-unused-vars` allows names matching `^[A-Z_]` and `_`-prefixed args
  (so React component imports and constants don't trip it).
- `npm run preview` — preview the prod build locally.
- `npm test` — `node:test` suites in `tests/`, no extra dependency.
- `npm run check:api` — live health check of every provider endpoint in use
  (~2 minutes, spaced out to respect the upstream limit).
- CI (`.github/workflows/ci.yml`) runs lint, tests and build.

There is no Prettier or TypeScript. Don't introduce them without asking.

## Conventions worth knowing

- API responses use `snake_case` (`poster_url`, `episode_count`,
  `ongoing_donghua`), and shapes differ per provider. Normalize in
  `src/services`, not in components.
- Donghua and comic endpoints return episodes **newest-first**. `<EpisodeList>`
  takes oldest-first; `donghuaEpisodeItems` does the reversal. The labels were
  swapped once — don't swap them back.
- Console logging in client production code is forbidden; gate it with
  `import.meta.env.DEV`.
- Inline styles are only for values computed at runtime (progress, bars).
- Pagination on donghua ongoing/completed list pages uses a
  `PAGE_SIZE_HINT = 24` heuristic for `hasMore` because the API does not
  return total pages. The Next button is disabled when items < hint or when
  loading.

## A11y baseline (don't regress)

- `<ErrorBoundary>` wraps `<Routes>` in `App.jsx` — keep it.
- `<Suspense fallback={<RouteFallback />}>` is the route-level loading state.
- `:focus-visible` ring is global (in `index.css`). Do not remove the global
  rule; instead override per-element if needed.
- Toggle buttons use `aria-pressed`. Dialogs use the native `<dialog>` through
  `Dialog.jsx`. The iframe in `EmbedPlayer` uses `referrerPolicy="no-referrer"`
  — keep that for privacy.

## Git / deploy

- Branch: `main` is the deploy branch. Vercel watches it.
- Commits: use prefix-style messages (`feat:`, `fix:`, `chore:`, `style:`,
  `perf:`), optionally scoped like `fix(api):`. Multi-line bodies via
  `git commit -F` are common in this repo — PowerShell mangles `-m ""`
  style multi-paragraph messages.
- Sitemap: `public/sitemap.xml` is hand-edited with `<lastmod>`. Update
  `lastmod` when you ship route changes that affect SEO surface.

## Known footguns

- `package.json` historically listed `axios` and `node-fetch` even though
  neither was used. They were removed; do not re-add unless actually needed.
- There is exactly one dark theme and no `data-theme`. Don't add a theme
  switcher without revisiting DESIGN.md.
- `.gitignore` deliberately ignores in-repo design docs (`BUG_*.md`,
  `NEOBRUTALISM_REDESIGN.md`, etc.), API response samples
  (`*_response.json`), and `CLAUDE.md`. Don't commit those even if you think
  they're useful — keep them local.
- Search Console "Couldn't fetch sitemap" is usually a property-mismatch
  problem in GSC, not a server problem. The file is served correctly with
  `application/xml`. If revisiting this, prefer a Domain property over a
  URL-prefix property.
