# MrFunk Design System

Single source of truth for every visual decision. If a token or component spec
is missing, add it here first, then use it. No raw hex outside `src/index.css`,
no magic pixel values where a token exists.

## 1. Direction: "Bioskop"

A dark screening room. The interface is black and quiet; poster art supplies
the colour. References chosen by the owner: Netflix (rails, billboard), HBO Max
(art bleeding into black), Crunchyroll (dense catalogue, episode-first pages).

Three ideas carry the identity:

1. **The billboard.** The first screen is one title, large, with its own poster
   blown up and blurred behind it. Provider posters are only 225px wide, so the
   sharp poster is never stretched: the blur is the backdrop, the real poster
   sits on top at its native size.
2. **Title-card type.** Titles are set in an extra-condensed heavy face, like a
   film poster. Long romanised titles fit where a wide face would wrap to five
   lines.
3. **One violet light.** Violet marks where you are and what is new: progress,
   active navigation, "episode baru". It is never decoration.

## 2. Colour

| Role | Token | Value |
|------|-------|-------|
| Page | `--bg` | `#08080B` |
| Panel | `--surface-1` | `#121217` |
| Control, chip | `--surface-2` | `#1C1C24` |
| Hover, track | `--surface-3` | `#292933` |
| Text | `--text-primary` | `#F5F5F7` |
| Text, secondary | `--text-secondary` | `#B4B4C0` |
| Text, muted | `--text-muted` | `#8A8A99` |
| Hairline | `--border-subtle` | `#1F1F28` |
| Control outline | `--border-default` | `#33333F` |
| Accent | `--accent` | `#8B5CF6` |
| Accent behind white text | `--accent-strong` | `#7C3AED` |
| Selected fill | `--accent-soft` | `rgba(139, 92, 246, .18)` |
| Accent as text | `--accent-text` | `#C9B8FD` |
| Primary action | `--cta-bg` / `--cta-fg` | `#FFFFFF` / `#08080B` |
| Rating | `--rating` | `#F0B34A` |
| Status | `--status-success` `--status-warning` `--status-error` | `#3CCB95` `#F0B34A` `#F0616A` |
| Scrim | `--scrim` | `rgba(8, 8, 11, .82)` |

- White sells the click, violet marks state. One primary button per view.
- Gradients exist only to blend artwork into `--bg` or to keep text on artwork
  readable. No decorative gradients, no glows.
- Text on any surface keeps at least 4.5:1.

## 3. Typography

- Display: `Sofia Sans Extra Condensed` 700/800 (`--font-display`)
- Interface: `Hanken Grotesk` 400–700 (`--font-body`)

| Level | Token | Size | Use |
|-------|-------|------|-----|
| Billboard | `--text-billboard` | `clamp(2.75rem, 7vw, 5.75rem)`, lh .9 | Home billboard |
| Title | `--text-title` | `clamp(2.25rem, 5vw, 4rem)`, lh .95 | Detail and page titles |
| Section | `--text-section` | `clamp(1.5rem, 2.4vw, 1.875rem)` | Rail and section headings |
| Lg | `--text-lg` | 1.125rem | Synopsis, leads |
| Base | `--text-base` | 1rem | Body |
| Sm | `--text-sm` | .875rem | Card titles, controls |
| Xs | `--text-xs` | .75rem | Metadata; the floor |

Sentence case. Counts, times and ratings use tabular numerals (`.num`).
Reading measure is capped at 65ch.

## 4. Space, shape, layout

- 4px base: `--space-1..16` = 4 8 12 16 20 24 32 40 48 64.
- Gutter `--gutter`: `clamp(16px, 4vw, 56px)`. Content stops at 1600px.
- Radius: `--radius-sm` 4px (chips, badges), `--radius-md` 6px (posters,
  buttons, inputs), `--radius-lg` 10px (panels, dialogs), `--radius-full` for
  circles and progress only.
- Poster grid: `auto-fill, minmax(min(148px, 29vw), 1fr)`; three across on a phone.
- Rails bleed to the screen edge so the cut-off card signals more.
- Breakpoints: 640, 900 (bottom bar gives way to header navigation), 1200.

## 5. Components

| Component | Rules |
|-----------|-------|
| **Button** | 44px high, `--radius-md`; `--sm` 36px, `--lg` 52px. Primary white, secondary `--surface-3`, ghost transparent. States: hover, active, focus-visible, disabled. |
| **PosterCard** (`AnimeCard`, `ComicCard`) | 2:3 art, title up to 2 lines, one metadata line. Badge top-left. Hover: art dims and the play disc appears; nothing moves in the layout. |
| **ContinueCard** | Poster at its own ratio beside kind, title and episode; progress bar along the bottom, remove button. One card per title. |
| **RankCard** | Poster overlapped by an outlined numeral, top 10 only. |
| **Rail** | Horizontal scroll with snap; arrows on pointer devices, disabled at either end; heading links to the full list. |
| **Billboard** | Up to 6 titles, 8s each, pauses on hover, focus, hidden tab and by button. Reduced motion starts paused. |
| **SiteHeader** | Transparent over a billboard, `--bg` once scrolled. Desktop: menus, search, account. Phone: logo, account. |
| **BottomBar** | Below 900px: Beranda, Cari, Jadwal, Daftar, Menu. Hidden in the comic reader. Menu opens a sheet with every destination. |
| **TitleHero** | Shared by anime, donghua and comic detail: blurred art, poster, title, facts, genres, actions, synopsis. |
| **ListButton** | Adds to the list; once added it becomes a native select with status and removal. |
| **EpisodeList** | Number tiles, ranges of 50, order toggle, watched and last-watched marks. |
| **QuickSearch** | `<dialog>`; Ctrl+K or "/". Arrow keys move, Enter opens. Empty state shows recent searches. |
| **PlayerBar** | Previous, next, skip opening, theater. Controls that cannot work on the current server are not shown. |
| **Support** | Donation link `https://teer.id/anrizz` in the desktop header, phone menu, footer and a panel at the end of Home with the top five donors. Owner's decision: keep all four. Always a quiet or secondary button, except inside the Home panel. |
| **State** (empty, error, loading) | Says what happened and offers one way forward. Skeletons match the final geometry. |

Icons come from `src/components/Icon.jsx`. No emoji in the interface.

## 6. Motion

`--transition-fast` 140ms, `--transition-normal` 240ms, `--transition-slow`
600ms, all `--ease-out`. Animate `transform` and `opacity` only. One staged
moment per page: the billboard entrance. `prefers-reduced-motion` turns
animation off.

## 7. Layers

Global: `--z-nav` 100, `--z-sheet` 200, `--z-toast` 400. Dialogs use the
browser top layer. Values 0–10 inside a component are local stacking.

## 8. Accessibility

- WCAG 2.2 AA. Visible `:focus-visible` ring on every control.
- Touch targets are at least 44px on coarse pointers.
- Dialogs and sheets are native `<dialog>`: focus is trapped and Escape closes.
- Toggles use `aria-pressed`, the current page uses `aria-current`.
- Video iframes keep `referrerPolicy="no-referrer"`.
