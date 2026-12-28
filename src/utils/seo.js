const SITE = 'https://www.mrfunk.my.id';
const SITE_NAME = 'MrFunk';
const DEFAULT_IMAGE = `${SITE}/icon-512.png`;

export const HOME_META = {
  title: 'MrFunk - Nonton Anime, Donghua & Baca Komik Sub Indo Gratis',
  description: 'Nonton anime dan donghua sub Indo serta baca manga, manhwa, dan manhua gratis di MrFunk. Update setiap hari.',
};

// Static routes. Detail pages set their own meta once data arrives.
const ROUTES = {
  '/': HOME_META,
  '/ongoing': { title: 'Anime Ongoing Sub Indo', description: 'Daftar anime yang sedang tayang dengan subtitle Indonesia, diperbarui setiap hari.' },
  '/completed': { title: 'Anime Completed Sub Indo', description: 'Kumpulan anime tamat subtitle Indonesia, siap ditonton sampai episode terakhir.' },
  '/genres': { title: 'Genre Anime', description: 'Cari anime sub Indo berdasarkan genre favoritmu.' },
  '/az-list': { title: 'Daftar Anime A-Z', description: 'Semua judul anime sub Indo, diurutkan dari A sampai Z.' },
  '/schedule': { title: 'Jadwal Tayang Anime', description: 'Jadwal rilis anime sub Indo dari Senin sampai Minggu.' },
  '/donghua-ongoing': { title: 'Donghua Ongoing Sub Indo', description: 'Donghua yang sedang tayang dengan subtitle Indonesia.' },
  '/donghua-completed': { title: 'Donghua Completed Sub Indo', description: 'Kumpulan donghua tamat subtitle Indonesia.' },
  '/donghua-genres': { title: 'Genre Donghua', description: 'Jelajahi donghua sub Indo berdasarkan genre, tahun, dan season.' },
  '/donghua-az': { title: 'Daftar Donghua A-Z', description: 'Semua judul donghua sub Indo, diurutkan dari A sampai Z.' },
  '/komik': { title: 'Baca Komik Bahasa Indonesia', description: 'Baca manga, manhwa, dan manhua bahasa Indonesia. Update chapter terbaru setiap hari.' },
  '/komik/genres': { title: 'Genre Komik', description: 'Cari manga, manhwa, dan manhua berdasarkan genre.' },
  '/komik/berwarna': { title: 'Komik Berwarna', description: 'Koleksi manga, manhwa, dan manhua full color bahasa Indonesia.' },
  '/komik/type/manga': { title: 'Baca Manga Bahasa Indonesia', description: 'Daftar manga Jepang bahasa Indonesia dengan chapter terbaru.' },
  '/komik/type/manhwa': { title: 'Baca Manhwa Bahasa Indonesia', description: 'Daftar manhwa Korea bahasa Indonesia dengan chapter terbaru.' },
  '/komik/type/manhua': { title: 'Baca Manhua Bahasa Indonesia', description: 'Daftar manhua China bahasa Indonesia dengan chapter terbaru.' },
  '/search': { title: 'Cari Anime, Donghua & Komik', noindex: true },
  '/history': { title: 'Riwayat', noindex: true },
  '/daftar': { title: 'Daftar Saya', noindex: true },
  '/akun': { title: 'Akun dan data', noindex: true },
  '/acak': { title: 'Pilihkan anime untukku', description: 'Bingung mau nonton apa? Dapatkan satu judul anime sub Indo secara acak.' },
};

export const routeMeta = (pathname) => ROUTES[pathname.replace(/(.)\/+$/, '$1')] ?? { title: SITE_NAME };

const clip = (text, max = 160) => {
  const s = String(text ?? '').replace(/\s+/g, ' ').trim();
  return s.length <= max ? s : `${s.slice(0, max - 1).trimEnd()}…`;
};

/** Resolve page meta into the exact values written to <head>. */
export const resolveMeta = ({ title, description, image, noindex = false }, pathname) => ({
  title: title.includes(SITE_NAME) ? title : `${title} | ${SITE_NAME}`,
  description: clip(description || HOME_META.description),
  image: /^https:/.test(image ?? '') ? image : DEFAULT_IMAGE,
  url: SITE + pathname.replace(/(.)\/+$/, '$1'),
  robots: noindex ? 'noindex, follow' : 'index, follow, max-image-preview:large',
});

const upsert = (selector, tag, attrs) => {
  let el = document.head.querySelector(selector);
  if (!el) {
    el = document.createElement(tag);
    document.head.append(el);
  }
  Object.entries(attrs).forEach(([k, v]) => el.setAttribute(k, v));
};
const metaName = (name, content) => upsert(`meta[name="${name}"]`, 'meta', { name, content });
const metaProp = (property, content) => upsert(`meta[property="${property}"]`, 'meta', { property, content });

export const applyMeta = (meta, pathname) => {
  const m = resolveMeta(meta, pathname);
  document.title = m.title;
  metaName('description', m.description);
  metaName('robots', m.robots);
  upsert('link[rel="canonical"]', 'link', { rel: 'canonical', href: m.url });
  metaProp('og:title', m.title);
  metaProp('og:description', m.description);
  metaProp('og:url', m.url);
  metaProp('og:image', m.image);
  metaName('twitter:title', m.title);
  metaName('twitter:description', m.description);
  metaName('twitter:image', m.image);
};
