<p align="center"><img src="public/ens/logo-alt.png" width="280" alt="En's Collections"></p>

# En's Collections

Website toko emas dan berlian **En's Collections** di Cirebon dan Bandung: cincin lamaran, cincin nikah, perhiasan berlian, dan emas En's Gold di tiga store.

Website ini sengaja **tidak menampilkan harga dan tidak punya keranjang atau checkout**. Setiap koleksi dan model cincin mengarah ke chat WhatsApp dengan pesan yang sudah terisi, atau ke kunjungan langsung ke store.

## Isi beranda

1. Hero dengan foto besar dan tombol chat WhatsApp
2. Jelajahi koleksi: cincin lamaran, cincin nikah, perhiasan berlian, emas En's Gold
3. Cincin nikah: emas berlian, silver berlian, palladium (tanpa berlian)
4. Tentang kami
5. En's Gold: emas untuk tabungan keluarga
6. Tiga store beserta alamat, hari dan jam buka, dan WhatsApp masing-masing
7. Berita terbaru (tiga berita terakhir; bagian ini muncul setelah ada berita yang terbit)
8. Feed Instagram
9. Layanan: resize dan grafir nama, box eksklusif, cuci berlian selamanya
10. Footer dengan kontak dan jam tutup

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
| Teks, kategori, model cincin, store, nomor WhatsApp, Instagram | `resources/js/pages/Home.tsx` (data di bagian atas file) |
| Foto | objek `photos` di `resources/js/pages/Home.tsx` |
| Tampilan dan tata letak beranda | `resources/css/home.css` |
| Judul halaman dan deskripsi SEO | `src/routes/web.rs` |
| Gambar share, favicon, nama situs di metadata | `src/app.rs` dan `public/ens/` |
| Warna merek dan font | `resources/views/app.html` |

Foto saat ini masih foto contoh dari Unsplash. Kalau foto asli En's Collections sudah ada, simpan di `public/ens/photos/` lalu arahkan objek `photos` ke file tersebut.

## Berita

Berita, promo, acara, dan koleksi baru ditulis dari dasbor, tanpa mengubah kode. Masuk di `/login`, lalu buka menu **Berita** (`/articles`). Yang bisa menulis berita: peran `admin` dan `editor`. Editor hanya melihat menu Berita, tidak melihat analitik atau daftar pengguna.

- **Daftar berita**: tabel dengan tab status (Semua, Draf, Terjadwal, Terbit), saringan kategori, pencarian judul yang langsung jalan saat mengetik, dan urutan menurut judul, waktu terbit, atau perubahan terakhir (klik judul kolom). Menu ⋮ di tiap baris berisi Ubah, Lihat di situs atau Pratinjau, dan Hapus; setelah menghapus, daftar tetap pada saringan yang sama.
- **Tulis berita**: judul, ringkasan (tampil di kartu berita dan saat dibagikan), isi dengan editor teks (subjudul, daftar, kutipan, tautan, foto), kategori, dan foto sampul. Alamat halaman (`/berita/judul-berita`) terisi otomatis dari judul.
- **Status**: *Draf* belum tampil di situs. *Terbit* langsung tampil, atau tampil otomatis pada waktu terbit yang dipilih (WIB) kalau waktunya masih nanti, tanpa perlu cron.
- **Pratinjau**: tombol *Pratinjau versi tersimpan* membuka tampilan berita seperti yang dilihat pengunjung, termasuk draf. Halaman pratinjau hanya bisa dibuka editor dan tidak diindeks Google.
- **Foto**: JPG, PNG, atau WebP sampai 10 MB. Foto sampul dipotong 16:9 (1600 × 900 dan 800 × 450), foto di isi berita diperkecil sampai lebar 1600. Semua foto disimpan ulang sebagai JPEG tanpa data EXIF, jadi lokasi GPS dari kamera ponsel tidak ikut terbit.
- **Tampilan di Google**: judul dan deskripsi SEO boleh dikosongkan; kalau kosong, judul dan ringkasan yang dipakai.
- **Kategori** (menu **Kategori berita**, `/articles/categories`): tambah dan ubah lewat jendela formulir (nama, alamat, deskripsi, dengan contoh tampilan di Google), cari, atur urutan dengan menyeret ⠿ (atau pilih lalu tekan panah atas/bawah), dan hapus lewat menu ⋮ di tiap baris. Situs mulai dengan empat kategori: Kabar toko, Promo, Acara, dan Koleksi baru. Setiap kategori punya halaman sendiri di `/berita/kategori/{slug}`; deskripsinya tampil di halaman itu dan di hasil Google. Kalau alamat (slug) kategori diubah, alamat lama otomatis dialihkan permanen (301) ke alamat baru. Kategori yang masih berisi berita tidak bisa dihapus (pindahkan beritanya dulu), dan minimal harus ada satu kategori. Tombol saring di `/berita` hanya menampilkan kategori yang sudah punya berita terbit, sesuai urutan di dasbor.

Yang otomatis mengikuti setiap berita yang terbit: halaman `/berita` dan halaman kategorinya, beranda, `sitemap.xml` (dengan tanggal perubahan; halaman kategori baru masuk setelah ada berita terbit), RSS di `/berita/feed.xml`, `llms.txt`, dan data terstruktur `NewsArticle` serta breadcrumb untuk Google. Isi berita dibersihkan di server (hanya tag yang aman yang disimpan), jadi teks yang ditempel dari Word atau situs lain tidak membawa skrip atau gaya yang merusak tampilan.

Foto berita disimpan di `storage/app/public/news/` dan dilayani aplikasi di `/storage/news/...`. Nama filenya acak dan tidak pernah berubah, jadi aman di-cache lama.

Foto yang sudah tidak dipakai berita mana pun (dihapus dari isi, diganti, milik berita yang dihapus, atau diunggah tapi beritanya tidak jadi disimpan) dihapus otomatis oleh `news:prune-images` setiap hari pukul 02.00 WIB lewat scheduler. Foto baru dihapus setelah berumur lebih dari 7 hari, jadi foto di berita yang masih ditulis dan belum disimpan tetap aman. Jalankan manual kapan saja dengan `./rustravel news:prune-images`.

## Tema musiman

Nuansa beranda untuk hari raya dan momen toko diatur dari dasbor, menu **Tema musiman** (`/seasons`), oleh peran `admin` dan `editor`. Tema hanya mengganti warna dan menambah satu efek cahaya halus di bagian atas beranda; isi halaman tidak berubah.

- **Tema**: nama momen (hanya untuk dasbor) dan nuansanya. Situs mulai dengan lima tema: Natal, Tahun Baru, Imlek, Valentine, dan Lebaran. Tema lain bisa ditambah sendiri, misalnya Hari Ibu dengan nuansa Kilau, yang memakai warna situs sendiri dan cocok untuk momen apa pun.
- **Jadwal**: tanggal mulai dan selesai (WIB). Beranda berganti sendiri tepat tengah malam, tanpa cron. Satu waktu hanya satu tema; jadwal yang bentrok ditolak.
- **Banner** (opsional): satu baris teks di atas menu selama tema tayang, untuk promo yang benar-benar berlaku. Tulis promonya di menu Berita lalu pilih di banner, supaya seluruh baris menaut ke halaman promo itu. Teks dan tautannya ada di HTML dari server, jadi terbaca mesin pencari. Tanpa berita, banner menawarkan chat WhatsApp.
- **Pratinjau**: membuka beranda dengan tema itu, hanya untuk pengelola yang sedang masuk.

Nuansa baru (warna dan efek) dibuat di kode: `resources/js/seasons/<kunci>.tsx`, `resources/css/seasons/<kunci>.css`, dan varian `SeasonLook` di `src/models/season.rs`.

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
- **Wajib** kalau aplikasi berjalan di belakang reverse proxy (Nginx, Caddy, Cloudflare, load balancer): isi `TRUSTED_PROXIES` dengan IP atau CIDR proxy tersebut. Tanpa ini aplikasi melihat IP proxy, bukan IP pengunjung, dan mengira semua permintaan memakai http. Akibatnya canonical dan sitemap memakai http, batas kirim analitik (240 per menit per IP) dan kunci login (5 percobaan gagal per email dan IP) berlaku untuk semua pengunjung sekaligus, dan kode harian anonim pengunjung menggabungkan semua orang menjadi satu.
- Pilih satu bentuk domain (dengan atau tanpa `www`) dan redirect 301 bentuk lainnya di reverse proxy. URL di atas mengikuti host yang diminta pengunjung, jadi tanpa redirect ini Google melihat dua versi situs.
- Pastikan `APP_ENV=production` dan `APP_DEBUG=false`.
- **Wajib**: pasang cron scheduler (lihat [Deploy produksi](#deploy-produksi)). Ringkasan analitik (setiap 5 menit), `analytics:prune` (menghapus data kunjungan rinci setelah sekitar 13 bulan, sesuai janji di halaman Privasi), `db:backup` (setiap hari), dan `news:prune-images` (menghapus foto berita yang tidak dipakai, setiap hari) hanya berjalan lewat `schedule:run`. Tanpa cron, dashboard tidak terisi, data lama tidak pernah dihapus, tidak ada cadangan, dan foto yang tidak dipakai menumpuk.
- Buat akun admin pertama dengan `users:create` (lihat [Akun admin](#akun-admin)). Jangan jalankan `db:seed` di produksi.
- Jalankan `npm run build:ssr` sebelum deploy, lalu jalankan `node bootstrap/ssr/app.js` di samping binary Rust (lewat process manager). Dengan `INERTIA_SSR=true`, Google langsung menerima isi halaman tanpa harus menjalankan JavaScript. Kalau server SSR mati, halaman otomatis kembali dirender di browser.
- Setelah online, daftarkan `https://DOMAIN/sitemap.xml` di Google Search Console dan Bing Webmaster Tools.

## Setelah online: SEO lokal

Bagian ini dikerjakan pemilik bisnis, di luar kode:

- **Google Search Console**: tambahkan `ensjewelry.com` sebagai Domain property (verifikasi lewat DNS TXT), kirim `https://ensjewelry.com/sitemap.xml`, lalu Request indexing untuk beranda dan ketiga halaman store.
- **Google Business Profile**: kolom Website tiap lokasi diarahkan ke halaman store-nya:
    - Karanggetas: `https://ensjewelry.com/store/karanggetas`
    - CSB Mall: `https://ensjewelry.com/store/csb-mall`
    - Paris Van Java: `https://ensjewelry.com/store/paris-van-java`

    Listing CSB Mall masih mengarah ke `enscollections.com`, yang tidak lagi bisa dibuka.
- **Nama, alamat, telepon, jam**: samakan di website dan di Google Maps. Jam tutup Karanggetas di Maps masih 17.00, padahal seharusnya 16.45. Nomor telepon Karanggetas dan Paris Van Java di Maps juga masih berbeda dengan di website.
- **Domain lama `enscollections.com`** (aktif sampai 2027): arahkan DNS-nya ke server, lalu redirect 301 ke `https://ensjewelry.com`.
- **Foto**: unggah foto asli tiap store ke Google Business Profile, dan ganti foto Unsplash di situs. Petunjuknya ada di bagian Mengubah konten.

## Deploy produksi

Contoh di bawah memakai `/srv/ens` di server: kode tiap rilis di `/srv/ens/current`, dan `storage/` permanen di `/srv/ens/storage` yang di-symlink ke `/srv/ens/current/storage`. Binary bernama `rustravel` (nama package di `Cargo.toml`).

1. Build di mesin build atau CI:

    ```bash
    cargo build --release
    npm ci
    npm run build:ssr
    ```

2. Salin ke server, ke folder rilis baru:
    - `target/release/rustravel`
    - `public/` (termasuk `public/build/` hasil build)
    - `resources/views/`
    - `bootstrap/ssr/`
    - `package.json` dan `package-lock.json`

    Lalu pasang paket Node yang dipakai server SSR, di folder rilis di server:

    ```bash
    npm ci --omit=dev
    ```

    `bootstrap/ssr/app.js` mengimpor React dan Inertia dari `node_modules/`, dan butuh `package.json` (`"type": "module"`). Tanpa keduanya server SSR gagal jalan dan halaman hanya dirender di browser.

    Migrasi sudah ikut di dalam binary. Folder `storage/` **tidak** ikut disalin: buat sekali di `/srv/ens/storage` (berisi `app/database.sqlite`, foto berita di `app/public/`, log, dan `backups/`), lalu symlink ke folder rilis. Folder ini tidak boleh terhapus saat deploy berikutnya.

3. Buat `.env` produksi di folder rilis (`/srv/ens/current`), atau isi semua variabelnya lewat environment process manager. Minimal:

    ```ini
    APP_ENV=production
    APP_DEBUG=false
    APP_KEY=base64:...
    APP_URL=https://DOMAIN
    TRUSTED_PROXIES=...
    INERTIA_SSR=true
    ```

    Buat `APP_KEY` baru khusus produksi dengan `./rustravel key:generate --show`, jangan pakai kunci dari lokal. Setelah online jangan diganti lagi, karena semua sesi login akan putus.

4. Jalankan migrasi sebelum versi baru melayani pengunjung:

    ```bash
    cd /srv/ens/current && ./rustravel migrate --force
    ```

5. Jalankan dan awasi proses berikut dengan process manager (misalnya systemd), dengan folder kerja `/srv/ens/current` (systemd: `WorkingDirectory=/srv/ens/current`):
    - server aplikasi: `./rustravel`
    - server SSR: `node bootstrap/ssr/app.js`

    `.env` hanya dibaca dari folder kerja. Kalau proses dijalankan dari folder lain dengan `APP_BASE_PATH`, `.env` tidak terbaca, jadi semua variabel di langkah 3 harus diisi lewat environment process manager.

    Setiap deploy, ganti file lalu restart keduanya.

6. Pasang cron scheduler (wajib):

    ```cron
    * * * * * cd /srv/ens/current && ./rustravel schedule:run >> /dev/null 2>&1
    ```

    Cek daftar jadwal dengan `./rustravel schedule:list`.

7. Arahkan uptime monitor atau health check load balancer ke `https://DOMAIN/up`. Alamat ini menjawab `200` selama aplikasi berjalan.

8. Atur cache dan kompresi di reverse proxy (Nginx/OpenResty). File di `public/build/assets/` punya hash di namanya, jadi aman di-cache setahun. File lain di `/ens/` tidak ber-hash, jadi cukup seminggu:

    ```nginx
    location ^~ /build/assets/ { add_header Cache-Control "public, max-age=31536000, immutable"; try_files $uri =404; }
    location ^~ /ens/fonts/    { add_header Cache-Control "public, max-age=31536000"; try_files $uri =404; }
    location ^~ /ens/          { add_header Cache-Control "public, max-age=604800"; try_files $uri =404; }

    gzip on;
    gzip_types text/css application/javascript image/svg+xml application/xml;
    # Kalau modul brotli tersedia:
    # brotli on; brotli_types text/css application/javascript image/svg+xml application/xml;
    ```

    Arahkan `root` ke folder `public/` rilis, atau teruskan blok di atas ke aplikasi dengan `proxy_pass` kalau file statis dilayani aplikasi. Aplikasi sudah mengirim `Strict-Transport-Security`, jadi jangan tambahkan header itu lagi di proxy, supaya tidak dobel.

Worker antrean (`queue:work`) belum dibutuhkan: aplikasi ini belum mengirim job ke antrean. Kalau nanti ada job, jalankan `./rustravel queue:work` sebagai proses ketiga dan restart setiap deploy.

### Akun admin

Setelah deploy pertama, buat akun admin:

```bash
./rustravel users:create --name="Nama Admin" --email=admin@DOMAIN --role=admin
```

Kata sandi ditanyakan tanpa ditampilkan (minimal 12 karakter). Peran lain: `analyst`, `viewer`, `editor` (hanya menulis berita), `staff`. Ubah peran dengan `./rustravel users:role EMAIL PERAN`.

Kalau lupa kata sandi atau terkunci, ganti kata sandi dari server:

```bash
./rustravel users:password admin@DOMAIN
```

Semua sesi login akun itu, termasuk "ingat saya", ikut keluar di semua perangkat. Kunci login setelah salah kata sandi lepas sendiri dalam satu menit.

**Jangan jalankan `db:seed` di produksi.** Seeder lokal membuat akun admin dan editor dengan kata sandi yang diketahui semua orang (`password`).

### Cadangan database

`db:backup` berjalan setiap hari pukul 01.00 WIB lewat scheduler. Perintah ini menyalin database SQLite secara konsisten (`VACUUM INTO`) ke `storage/backups/database-YYYY-MM-DD-HHMMSS.sqlite` (waktu UTC) dan menyimpan 14 cadangan terbaru. Jalankan manual kapan saja dengan `./rustravel db:backup`.

Cadangan di server yang sama ikut hilang kalau servernya rusak, jadi salin rutin ke tempat lain, misalnya dari komputer lain:

```bash
rsync -av USER@SERVER:/srv/ens/storage/backups/ ./ens-backups/
rsync -av USER@SERVER:/srv/ens/storage/app/public/ ./ens-backups/public/
```

`db:backup` hanya menyalin database. Foto berita ada di `storage/app/public/`, jadi baris kedua di atas ikut menyalinnya. Memulihkan foto cukup dengan menyalin folder itu kembali ke tempatnya.

Memulihkan dari cadangan:

1. Hentikan server aplikasi dan matikan cron scheduler sementara.
2. Simpan dulu database yang sekarang: `mv storage/app/database.sqlite storage/app/database.sqlite.lama`, lalu hapus `storage/app/database.sqlite-wal` dan `storage/app/database.sqlite-shm` kalau ada.
3. Salin cadangan: `cp storage/backups/database-....sqlite storage/app/database.sqlite`.
4. Jalankan `./rustravel migrate --force`, lalu nyalakan lagi server dan cron.

## Store

- **Karanggetas**: Jl. Karanggetas No. 216, Pekalipan, Cirebon (Senin–Sabtu 09.00–16.45, Minggu tutup)
- **CSB Mall**: Cirebon Super Block, lantai LG, Kesambi, Cirebon (setiap hari 10.00–22.00)
- **Paris Van Java**: RLB II, Sukajadi, Bandung (setiap hari 10.00–22.00)

Instagram: [@enscollections](https://www.instagram.com/enscollections/)
