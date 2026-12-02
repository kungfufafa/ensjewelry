<p align="center"><img src="public/ens/logo-full.png" width="280" alt="En's Collections"></p>

# En's Collections

Website toko emas dan berlian **En's Collections** di Cirebon dan Bandung: cincin lamaran, cincin nikah, perhiasan berlian, dan emas En's Gold di tiga showroom.

Website ini sengaja **tidak menampilkan harga dan tidak punya keranjang atau checkout**. Setiap koleksi dan model cincin mengarah ke chat WhatsApp dengan pesan yang sudah terisi, atau ke kunjungan langsung ke showroom.

## Isi beranda

1. Hero dengan foto besar dan tombol chat WhatsApp
2. Jelajahi koleksi: cincin lamaran, cincin nikah, perhiasan berlian, emas En's Gold
3. Cincin nikah: silver berlian, palladium, emas berlian
4. Tentang kami
5. En's Gold: emas untuk tabungan keluarga
6. Tiga showroom beserta alamat, jam tutup, dan WhatsApp masing-masing
7. Feed Instagram
8. Layanan: resize dan grafir nama, box eksklusif, cuci berlian selamanya
9. Footer dengan kontak dan jam tutup

## Teknologi

- [Laravel for Rust](https://laravel.com/rust/docs) (`laravel-rust` 0.1) untuk server, routing, dan metadata SEO
- [Inertia](https://laravel.com/rust/docs/inertia) v3 + React 19 + TypeScript untuk halaman
- Tailwind CSS v4 dan Vite Plus untuk aset frontend
- SQLite untuk database (sesi, cache, antrean)
- Design system En's Collections (font Fraunces dan Figtree, motion, layout) di `public/ens`

## Kebutuhan

- Rust 1.99 atau lebih baru
- Node.js 22.18+ atau 24.11+
- [Laravel CLI](https://laravel.com/rust/docs/installation) (opsional; tanpa CLI, ganti `laravel <perintah>` dengan `cargo run -- <perintah>`)

## Menjalankan di lokal

```bash
git clone https://github.com/kungfufafa/ensjewelry.git
cd ensjewelry
cp .env.example .env
npm install
laravel key:generate
laravel migrate
laravel dev
```

Buka http://127.0.0.1:8000. `laravel dev` menjalankan server Rust bersama Vite. Tanpa Laravel CLI, pakai `npm run dev`: perintah ini menjalankan server, worker antrean, dan Vite sekaligus, lalu memuat ulang server saat file Rust berubah.

Database SQLite dibuat di `storage/app/database.sqlite` dan tidak ikut ter-commit.

## Mengubah konten

| Yang diubah | Lokasi |
| --- | --- |
| Teks, kategori, model cincin, showroom, nomor WhatsApp, Instagram | `resources/js/pages/Home.tsx` (data di bagian atas file) |
| Foto | objek `photos` di `resources/js/pages/Home.tsx` |
| Tampilan dan tata letak beranda | `resources/css/home.css` |
| Judul halaman dan deskripsi SEO | `src/routes/web.rs` |
| Gambar share, favicon, nama situs di metadata | `src/app.rs` dan `public/ens/` |
| Warna merek dan font | `resources/views/app.html` |

Foto saat ini masih foto contoh dari Unsplash. Kalau foto asli En's Collections sudah ada, simpan di `public/ens/photos/` lalu arahkan objek `photos` ke file tersebut.

## Perintah pengembangan

```bash
cargo test                    # test Rust
cargo clippy --all-targets    # lint Rust
cargo fmt                     # format Rust
npm run types:check           # cek tipe TypeScript
npm run check                 # lint dan format frontend (npm run check:fix untuk memperbaiki)
npm run build                 # build aset produksi
```

GitHub Actions menjalankan semua pengecekan di atas di setiap push ke `main` dan setiap pull request.

## Sebelum online

- Isi `APP_URL` di `.env` dengan domain asli (https). Gambar share, canonical, sitemap, robots.txt, dan structured data memakai domain ini.
- Kalau aplikasi berjalan di belakang reverse proxy, isi `TRUSTED_PROXIES` supaya semua URL di atas memakai https.
- Pilih satu bentuk domain (dengan atau tanpa `www`) dan redirect 301 bentuk lainnya di reverse proxy. URL di atas mengikuti host yang diminta pengunjung, jadi tanpa redirect ini Google melihat dua versi situs.
- Pastikan `APP_ENV=production` dan `APP_DEBUG=false`.
- Cek ulang jam tutup tiap showroom di `Home.tsx` (Karanggetas 17.00, CSB Mall dan Paris Van Java 22.00).
- Jalankan `npm run build:ssr` sebelum deploy, lalu jalankan `node bootstrap/ssr/app.js` di samping binary Rust (lewat process manager). Dengan `INERTIA_SSR=true`, Google langsung menerima isi halaman tanpa harus menjalankan JavaScript. Kalau server SSR mati, halaman otomatis kembali dirender di browser.
- Setelah online, daftarkan `https://DOMAIN/sitemap.xml` di Google Search Console dan Bing Webmaster Tools.

## Showroom

- **Karanggetas**: Jl. Karanggetas No. 216, Pekalipan, Cirebon
- **CSB Mall**: Cirebon Super Block, lantai LG, Kesambi, Cirebon
- **Paris Van Java**: RLB II, Sukajadi, Bandung

Instagram: [@enscollections](https://www.instagram.com/enscollections/)
