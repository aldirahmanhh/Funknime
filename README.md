<div align="center">
  <img src="public/logo.png" alt="MrFunk" width="120" />
  <h1>MrFunk</h1>
  <p><b>Nonton anime, donghua, & baca komik sub Indo — satu tempat, gratis.</b></p>

  ![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=white)
  ![Vite](https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white)
  ![Vercel](https://img.shields.io/badge/Deployed-Vercel-000?logo=vercel)
  ![License](https://img.shields.io/badge/License-CC_BY--NC--ND_4.0-lightgrey)
  [![Trakteer](https://img.shields.io/badge/Trakteer-Donasi-red?logo=buymeacoffee&logoColor=white)](https://teer.id/anrizz)

  <br/>
  <a href="https://www.mrfunk.my.id"><b>Live Site</b></a> &nbsp;·&nbsp;
  <a href="https://teer.id/anrizz"><b>Trakteer</b></a> &nbsp;·&nbsp;
  <a href="https://github.com/aldirahmanhh/Funknime/issues"><b>Report Bug</b></a>
</div>

---

## Apa ini?

MrFunk ngambil data dari beberapa provider anime & komik (Otakudesu, Animekompi, Samehadaku, BacaKomik, dll) lewat satu API, terus nampilin semuanya di satu website yang enak dipake.

Fitur utamanya:
- **Multi-provider** — otomatis fallback kalau satu server mati
- **Anime + Donghua + Komik** — tiga konten dalam satu tempat
- **Lanjut nonton** — nyimpen progress sampai menit & detik terakhir
- **Daftar Saya** — rencana, sedang ditonton, selesai, plus tanda kalau ada episode baru
- **Login opsional** — langsung pake tanpa akun, atau masuk lewat Discord biar datanya sama di semua perangkat

## Tech

| | |
|---|---|
| Frontend | React 19 + Vite 8 |
| Routing | React Router v7 |
| Hosting | Vercel (serverless) |
| Data | [Sankavollerei API](https://www.sankavollerei.web.id) |
| Donasi | [Trakteer API](https://trakteer.id) |

## Jalanin di lokal

```bash
git clone https://github.com/aldirahmanhh/Funknime.git
cd Funknime
npm install
npm run dev
```

Build production:
```bash
npm run build
```

Cek sebelum push:
```bash
npm run lint
npm test
npm run check:api   # endpoint provider mana yang masih hidup
```

## Login Discord dan sinkronisasi (opsional)

Tanpa pengaturan ini situs tetap jalan, tombol loginnya cuma ga muncul.

1. Bikin aplikasi di [Discord Developer Portal](https://discord.com/developers/applications), buka **OAuth2**, lalu daftarkan redirect:
   - `https://www.mrfunk.my.id/api/auth/callback`
   - `http://localhost:5173/api/auth/callback` (buat lokal)
2. Isi environment variable di Vercel (atau `.env.local` buat lokal):

| Nama | Isi |
|---|---|
| `DISCORD_CLIENT_ID` | Client ID aplikasi |
| `DISCORD_CLIENT_SECRET` | Client Secret aplikasi |
| `AUTH_SECRET` | Teks acak minimal 32 karakter |

3. Buat sinkronisasi antar perangkat, sambungkan database **Upstash Redis** dari tab Storage di Vercel. Vercel ngisi `KV_REST_API_URL` dan `KV_REST_API_TOKEN` sendiri.
4. Deploy ulang.

## Struktur

```
src/
├── components/    # semua halaman & komponen
├── hooks/         # pagination, fallback gambar, meta halaman, data pengguna
├── services/      # http.js (fetch + cache + rate limit), api.js (endpoint), episode, akun
├── utils/         # riwayat, daftar, statistik, SEO, gabung data
├── main.jsx       # entry point
api/               # fungsi Vercel: login, sinkronisasi, proksi
```

## Fitur lengkap

- Search gabungan (Anime + Donghua + Komik), pencarian cepat `Ctrl+K` dari halaman mana aja
- Daftar Saya dengan status + tanda episode baru
- Rekomendasi judul mirip, dan "Pilihkan untukku" kalau bingung
- Mode teater, pintasan keyboard, lewati opening
- Statistik tontonan, cadangkan dan pulihkan data lewat file
- Streaming anime multi-server dengan quality selector
- Donghua (ongoing, completed, genre, A-Z)
- Komik — BacaKomik provider
  - Terbaru, Populer, Top Peringkat, Rekomendasi
  - Browse by Genre, Type (Manga/Manhwa/Manhua)
  - Komik Berwarna, Chapter Reader (scroll & paginated)
- Jadwal tayang harian
- Browse genre dari 2 provider
- Daftar A-Z (anime & donghua)
- Watch history + resume dari menit terakhir
- Episode berikutnya otomatis
- Komik lanjut dari halaman terakhir
- Download batch (Otakudesu)
- Trakteer donasi + leaderboard top donatur
- Responsive (mobile, tablet, desktop)
- Tampilan "Bioskop": satu tema gelap, poster jadi sumber warnanya

## Credits

- **API** — [Sankavollerei](https://www.sankavollerei.web.id) (gratis, maksimal 30 permintaan per menit per IP; tiga pelanggaran berujung ban permanen)
- **Donasi** — [Trakteer](https://teer.id/anrizz)
- **Icons** — Inline SVG set buatan sendiri (tanpa dependency)

## Dukung project ini

Kalau kamu suka MrFunk, dukung lewat Trakteer:

[![Trakteer](https://img.shields.io/badge/Trakteer-Donasi_Sekarang-red?style=for-the-badge&logo=buymeacoffee&logoColor=white)](https://teer.id/anrizz)

Atau cukup kasih star di repo ini — itu juga udah bantu banget.

## Lisensi

Lisensi: **[CC BY-NC-ND 4.0](https://creativecommons.org/licenses/by-nc-nd/4.0/)** — detail lengkap ada di file `LICENSE`.

## Disclaimer

Project ini dibuat buat belajar. Semua konten disediakan oleh pihak ketiga, MrFunk ga nyimpen file apapun.