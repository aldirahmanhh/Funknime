/** Site map used by the header, the phone menu and the footer. */
export const CATALOGUE = [
  {
    label: 'Anime',
    to: '/ongoing',
    links: [
      { to: '/ongoing', label: 'Sedang tayang' },
      { to: '/completed', label: 'Sudah tamat' },
      { to: '/genres', label: 'Genre' },
      { to: '/az-list', label: 'A–Z' },
    ],
  },
  {
    label: 'Donghua',
    to: '/donghua-ongoing',
    links: [
      { to: '/donghua-ongoing', label: 'Sedang tayang' },
      { to: '/donghua-completed', label: 'Sudah tamat' },
      { to: '/donghua-genres', label: 'Genre' },
      { to: '/donghua-az', label: 'A–Z' },
    ],
  },
  {
    label: 'Komik',
    to: '/komik',
    links: [
      { to: '/komik', label: 'Terbaru' },
      { to: '/komik/type/manga', label: 'Manga' },
      { to: '/komik/type/manhwa', label: 'Manhwa' },
      { to: '/komik/type/manhua', label: 'Manhua' },
      { to: '/komik/berwarna', label: 'Berwarna' },
      { to: '/komik/genres', label: 'Genre' },
    ],
  },
];

export const PERSONAL = [
  { to: '/daftar', label: 'Daftar Saya', icon: 'bookmark' },
  { to: '/history', label: 'Riwayat', icon: 'history' },
  { to: '/acak', label: 'Pilihkan untukku', icon: 'shuffle' },
  { to: '/akun', label: 'Akun dan data', icon: 'user' },
];

export const DONATE_URL = 'https://teer.id/anrizz';
