/**
 * Inline SVG icon set — MrFunk design system (DESIGN.md §5).
 * Single visual voice: 24px grid, 2px stroke, round caps.
 * Usage: <Icon name="search" size={18} />
 * No icon font, no external dependency, tree-shakeable by nature.
 */

const PATHS = {
  search: (
    <>
      <circle cx="11" cy="11" r="7" />
      <path d="m21 21-4.3-4.3" />
    </>
  ),
  play: <path d="M8 5.5v13l11-6.5z" fill="currentColor" stroke="none" />,
  pause: (
    <>
      <rect x="6" y="5" width="4" height="14" rx="1" fill="currentColor" stroke="none" />
      <rect x="14" y="5" width="4" height="14" rx="1" fill="currentColor" stroke="none" />
    </>
  ),
  heart: <path d="M19.5 12.6 12 20l-7.5-7.4a5 5 0 1 1 7.5-6.6 5 5 0 1 1 7.5 6.6Z" />,
  menu: <path d="M4 7h16M4 12h16M4 17h16" />,
  close: <path d="M6 6l12 12M18 6L6 18" />,
  'arrow-left': <path d="M19 12H5m0 0 6-6m-6 6 6 6" />,
  'arrow-right': <path d="M5 12h14m0 0-6-6m6 6-6 6" />,
  'chevron-down': <path d="m6 9 6 6 6-6" />,
  'chevron-up': <path d="m18 15-6-6-6 6" />,
  'chevron-left': <path d="m15 18-6-6 6-6" />,
  plus: <path d="M12 5v14M5 12h14" />,
  shuffle: <path d="M3 7h3.5c1.6 0 3 .8 3.9 2.1l3.2 5.8A4.5 4.5 0 0 0 17.5 17H21m0 0-3-3m3 3-3 3M3 17h3.5c1.3 0 2.5-.5 3.3-1.4M14.2 8.4A4.5 4.5 0 0 1 17.5 7H21m0 0-3-3m3 3-3 3" />,
  user: (
    <>
      <circle cx="12" cy="8" r="4" />
      <path d="M4.5 20.5a7.5 7.5 0 0 1 15 0" />
    </>
  ),
  upload: <path d="M12 15V3m0 0 4 4m-4-4L8 7M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" />,
  'skip-forward': <path d="M5 5.5v13l9-6.5zM18 5v14" />,
  theater: (
    <>
      <rect x="2.5" y="6" width="19" height="12" rx="2" />
      <path d="M7 10v4m10-4v4" />
    </>
  ),
  keyboard: (
    <>
      <rect x="2.5" y="6" width="19" height="12" rx="2" />
      <path d="M6.5 10h.01M10 10h.01M14 10h.01M17.5 10h.01M8 14h8" />
    </>
  ),
  discord: <path fill="currentColor" stroke="none" d="M20.317 4.37a19.791 19.791 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028c.462-.63.874-1.295 1.226-1.994a.076.076 0 0 0-.041-.106 13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128c.126-.094.252-.192.372-.291a.074.074 0 0 1 .077-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 0 1 .078.009c.12.099.246.198.373.292a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.892.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.03zM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.157 2.418zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.418-2.157 2.418z" />,
  'chevron-right': <path d="m9 18 6-6-6-6" />,
  star: (
    <path d="m12 3.5 2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8L3.5 9.7l5.9-.9z" />
  ),
  clock: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </>
  ),
  calendar: (
    <>
      <rect x="4" y="5" width="16" height="16" rx="2" />
      <path d="M4 10h16M8 3v4m8-4v4" />
    </>
  ),
  flame: <path d="M12 3s1 2.4 1 4c2-.5 3-2 3-2 .6 1.2 1 2.6 1 4a5 5 0 0 1-10 0c0-1.6.6-3 1.5-4.2C9.4 3.6 12 3 12 3Zm0 18a3 3 0 0 0 3-3c0-1.5-1.4-2.6-3-4.5-1.6 1.9-3 3-3 4.5a3 3 0 0 0 3 3Z" />,
  monitor: (
    <>
      <rect x="3" y="4" width="18" height="13" rx="2" />
      <path d="M8 21h8m-4-4v4" />
    </>
  ),
  book: <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5zm0 0V20.5M20 18v3H6.5" />,
  layers: <path d="m12 3 9 5-9 5-9-5zm9 9-9 5-9-5m18 4-9 5-9-5" />,
  download: <path d="M12 3v12m0 0 4-4m-4 4-4-4M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" />,
  info: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 8h.01M11 12h1v4h1" />
    </>
  ),
  alert: (
    <>
      <path d="M10.3 4.1 3 17a2 2 0 0 0 1.7 3h14.6a2 2 0 0 0 1.7-3L13.7 4.1a2 2 0 0 0-3.4 0Z" />
      <path d="M12 9v4m0 4h.01" />
    </>
  ),
  check: <path d="m4 12.5 5 5L20 6.5" />,
  'external-link': <path d="M15 4h5v5m0-5-8 8M19 13.9V19a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h5.1" />,
  home: <path d="m4 10 8-6 8 6v9a2 2 0 0 1-2 2h-4v-6h-4v6H6a2 2 0 0 1-2-2z" />,
  grid: (
    <>
      <rect x="4" y="4" width="7" height="7" rx="1" />
      <rect x="13" y="4" width="7" height="7" rx="1" />
      <rect x="4" y="13" width="7" height="7" rx="1" />
      <rect x="13" y="13" width="7" height="7" rx="1" />
    </>
  ),
  refresh: <path d="M20 11a8 8 0 1 0-2.3 6.3M20 5v6h-6" />,
  'wifi-off': <path d="M3 3l18 18M8.5 16.4a5 5 0 0 1 7 0M5 12.9a10 10 0 0 1 3-2M2 8.8A15 15 0 0 1 7 6M22 8.8a15 15 0 0 0-9.5-2.7M12 20h.01" />,
  history: <path d="M3 12a9 9 0 1 0 9-9 9 9 0 0 0-7.6 4.2M3 3v5h5m4-1v5l3.5 2" />,
  bookmark: <path d="M6 3.5h12V21l-6-4.2L6 21z" />,
  'bookmark-filled': <path d="M6 3.5h12V21l-6-4.2L6 21z" fill="currentColor" stroke="none" />,
  'flag-jp': (
    <>
      <rect x="3" y="6.5" width="18" height="11" rx="1.5" fill="#F2F2F7" stroke="none" />
      <circle cx="12" cy="12" r="3" fill="#BC002D" stroke="none" />
    </>
  ),
  'flag-kr': (
    <>
      <rect x="3" y="6.5" width="18" height="11" rx="1.5" fill="#F2F2F7" stroke="none" />
      <circle cx="12" cy="12" r="2.8" fill="#CD2E3A" stroke="none" />
      <path d="M9.2 12a2.8 2.8 0 0 0 5.6 0z" fill="#0047A0" stroke="none" />
      <path d="M5.6 8.6l1.4 1M18.4 8.6l-1.4 1M5.6 15.4l1.4-1M18.4 15.4l-1.4-1" stroke="#12121A" strokeWidth="1.1" />
    </>
  ),
  'flag-cn': (
    <>
      <rect x="3" y="6.5" width="18" height="11" rx="1.5" fill="#DE2910" stroke="none" />
      <path d="M7.2 9.3l.8 1.7 1.9.3-1.4 1.3.4 1.9-1.7-.9-1.7.9.3-1.9-1.4-1.3 1.9-.3z" fill="#FFDE00" stroke="none" />
      <circle cx="10.6" cy="9.4" r=".7" fill="#FFDE00" stroke="none" />
      <circle cx="11.6" cy="11.4" r=".7" fill="#FFDE00" stroke="none" />
      <circle cx="10.6" cy="13.6" r=".7" fill="#FFDE00" stroke="none" />
    </>
  ),
  list: <path d="M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01" />,
  sparkle: <path d="M12 3v4m0 10v4m-9-9h4m10 0h4M5.6 5.6l2.8 2.8m7.2 7.2 2.8 2.8m0-12.8-2.8 2.8M8.4 15.6l-2.8 2.8" />,
};

export default function Icon({ name, size = 20, className = '', ...rest }) {
  const path = PATHS[name];
  if (!path) return null;
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
      focusable="false"
      {...rest}
    >
      {path}
    </svg>
  );
}
