import { readJSON, writeJSON } from './storage.js';

/**
 * Viewing time per day, stored per device so that syncing two devices adds
 * their time instead of overwriting it. Time is only known on servers whose
 * player reports progress; other episodes count as opened.
 */
export const STATS_KEY = 'mrfunk_stats';
const DEVICE_KEY = 'mrfunk_device';
// Progress arrives every 5 seconds. A larger jump is a seek or a pause.
const MAX_STEP_SECONDS = 15;

const deviceId = () => {
  let id = readJSON(DEVICE_KEY, null);
  if (!id) {
    id = Math.random().toString(36).slice(2, 12);
    writeJSON(DEVICE_KEY, id);
  }
  return id;
};

export const dayKey = (date = new Date()) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

const update = (change) => {
  const all = readJSON(STATS_KEY, {});
  const id = deviceId();
  const mine = { days: {}, opens: {}, ...all[id] };
  change(mine);
  writeJSON(STATS_KEY, { ...all, [id]: mine });
};

export const recordOpen = (kind) => update(({ opens }) => { opens[kind] = (opens[kind] ?? 0) + 1; });

/** Turns playback positions into watched seconds. One instance per episode. */
export const createWatchMeter = () => {
  let last = null;
  return (position) => {
    const step = last === null ? 0 : position - last;
    last = position;
    if (!(step > 0 && step <= MAX_STEP_SECONDS)) return;
    update(({ days }) => {
      const today = dayKey();
      days[today] = Math.round((days[today] ?? 0) + step);
    });
  };
};

const shiftDay = (date, by) => new Date(date.getFullYear(), date.getMonth(), date.getDate() + by);

/** Totals across devices, the last seven days and the current streak. */
export const summarizeStats = (stats, now = new Date()) => {
  const days = {};
  const opens = { anime: 0, donghua: 0, komik: 0 };
  for (const device of Object.values(stats)) {
    for (const [day, sec] of Object.entries(device.days ?? {})) days[day] = (days[day] ?? 0) + sec;
    for (const kind of Object.keys(opens)) opens[kind] += device.opens?.[kind] ?? 0;
  }
  const week = Array.from({ length: 7 }, (_, i) => {
    const date = shiftDay(now, i - 6);
    return { date, seconds: days[dayKey(date)] ?? 0 };
  });
  // Today may simply not have started yet, so it does not break a streak.
  let streak = 0;
  for (let back = days[dayKey(now)] ? 0 : 1; days[dayKey(shiftDay(now, -back))]; back += 1) streak += 1;
  return { totalSeconds: Object.values(days).reduce((sum, s) => sum + s, 0), week, streak, opens };
};

export const getStats = () => readJSON(STATS_KEY, {});
