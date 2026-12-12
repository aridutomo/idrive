# iDrive

Penyimpanan file pribadi ala Google Drive — backend **Rust (axum + SQLite)**, frontend PWA
tanpa build step (di-embed ke dalam binary). File disimpan di disk PC ini.

## Fitur
- Login (username **atau** email). Tidak ada daftar mandiri — akun hanya dibuat Super Admin.
- **Grup** dengan kode + level akses: `super_admin` (akses penuh, kelola user & grup) / `user`.
  Grup bawaan: `SA` (Super Admin) dan `USR` (User). Kuota per user (opsional).
- Folder bertingkat, upload file / folder / kamera (HP), drag & drop (desktop).
- Upload per potongan 8 MB: lolos batas 100 MB Cloudflare, otomatis mencoba lagi bila sinyal putus.
- Thumbnail gambar (orientasi EXIF), preview gambar/video/audio/PDF/teks, swipe antar file.
- Ganti nama, pindah, bintang, pilih banyak (tekan lama di HP), cari, filter, urutkan, list/grid.
- Sampah (otomatis terhapus 30 hari), link berbagi publik (file / folder), unduh folder sebagai ZIP.
- PWA: bisa di-install, tombol back Android menutup sheet/preview, mode gelap otomatis.
- **Tab Foto**: semua foto & video dikelompokkan per tanggal diambil (EXIF / metadata video, zona
  waktu default WIB, ubah lewat env `TZ_OFFSET_MINUTES`). Thumbnail HEIC (libheif) & video (ffmpeg).
- **Simpan ke Galeri** (Web Share): di iPhone pilih *Simpan Gambar/Video*.
- **Backup otomatis iPhone** lewat aplikasi Pintasan: token pribadi (`/api/backup/*` saja),
  `GET /api/backup/check?name=&taken=` → `baru`/`ada`, `POST /api/backup/upload?name=&taken=`
  (body = file mentah, maks 100 MB) → folder `Kamera iPhone/TAHUN-BULAN`. Panduan di halaman `/backup`.

## Struktur
```
src/        backend Rust (main, auth, files, upload, share, admin, db)
static/     index.html, app.css, app.js, sw.js, manifest, icons
deploy/     contoh konfigurasi Nginx
```
Data: `/home/KAWALI/data/idrive` → `drive.db` (metadata), `blobs/` (isi file), `thumbs/`, `tmp/`.

## Deploy (server KAWALI)
- Checkout server: `/home/KAWALI/apps/idrive/production` (branch `main`) → https://idrive.anaki.id
- Override: `/home/KAWALI/infra/compose/idrive-production.yml` (container `idrive`, data
  `/home/KAWALI/data/idrive`, port `127.0.0.1:18100`, `web-network`)
- Script: `/home/KAWALI/infra/jenkins/pipelines/deploy-idrive.sh production`, dijalankan job Jenkins `idrive`
- Alur: kerjakan di `~/Dev/idrive` → push ke `main` → jalankan job `idrive` di https://jenkins.anaki.id

Deploy manual setara:
```bash
bash /home/KAWALI/infra/jenkins/pipelines/deploy-idrive.sh production
```

## Menjalankan lokal (development)
```bash
docker compose up -d --build      # data di ./data
```
`.env.production` (di checkout server) berisi `ADMIN_USER`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` — hanya dipakai
saat database masih kosong untuk membuat Super Admin pertama.

## Backup
Cukup salin folder `/home/KAWALI/data/idrive` (hentikan container dulu, atau salin `drive.db`
dengan `sqlite3 drive.db ".backup x.db"`).
