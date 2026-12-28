/** Provider rating as plain text: "★ 7.10", "8.18" and { value } all occur. */
export const scoreText = (score) => {
  const raw = score !== null && typeof score === 'object' ? score.value : score;
  const value = String(raw ?? '').replace(/[^\d.]/g, '');
  return parseFloat(value) > 0 ? value : null;
};

const STATUS_TEXT = { ongoing: 'Sedang tayang', completed: 'Tamat' };
export const statusText = (status) => STATUS_TEXT[String(status ?? '').trim().toLowerCase()] ?? status;

export const animePath = (provider, id) => (provider === 'donghua'
  ? `/donghua/${encodeURIComponent(id)}`
  : `/anime/${provider || 'otakudesu'}/${encodeURIComponent(id)}`);

/** "Ep 7 · Minggu" while airing, "11 episode" once complete. */
export const episodeText = ({ episodes, releaseDay }) => {
  if (!(Number(episodes) > 0)) return releaseDay || null;
  return releaseDay ? `Ep ${episodes} · ${releaseDay}` : `${episodes} episode`;
};
