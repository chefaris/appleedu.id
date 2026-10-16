# appleEdu V1.0 Stable — Paket Final Go-Live

Build: 11 Agustus 2026<br>
Core roadmap: Phase 01–10 selesai.

## Isi Paket

- `source/backend/` — source Laravel appleEdu lengkap, tanpa `vendor`.
- `source/frontend/` — source React/Vite appleEdu lengkap, tanpa `node_modules`.
- `docker-compose.production.yml` — PostgreSQL 18, Redis 8, backend PHP/Apache, frontend Nginx.
- `docker-compose.staging.yml` — stack staging terisolasi dengan volume dan port sendiri.
- `.env.staging.example` — template konfigurasi staging tanpa secret.
- `.env.production.example` — template konfigurasi production.
- `install-vps.sh` — instalasi otomatis Ubuntu + Docker + Nginx + HTTPS.
- `scripts/backup.sh` — backup PostgreSQL + upload + env.
- `scripts/restore.sh` — restore backup dengan konfirmasi.
- `scripts/test-disaster-recovery.sh` — uji dump/restore PostgreSQL dan storage pada database uji terisolasi.
- `scripts/create-admin.sh` — membuat sekolah dan administrator pertama.
- `scripts/update.sh` — backup, rebuild, migrate, start.
- `docs/` — Manual Book PDF/DOCX serta panduan Portal Superadmin dan tenant go-live.

## Arsitektur Production

```text
Internet
   |
HTTPS :443
   |
Nginx host + Certbot
   |
127.0.0.1:8080
   |
Frontend Nginx container
   |--------------------|
React/PWA static       /api, /sanctum, /storage
                         |
                   Backend PHP 8.4 + Apache
                         |
              -------------------------
              |                       |
         PostgreSQL 18             Redis 8
```

PostgreSQL dan Redis **tidak dipublish ke internet**. Frontend container hanya bind ke `127.0.0.1:${APP_PORT}` (default `8080`); domain publik masuk melalui Nginx host. Pada VPS bersama, pilih port loopback yang tidak sedang listen dan tidak dituju oleh upstream Nginx lain. Installer memeriksa kedua kondisi tersebut dan mempertahankan nilai `APP_PORT` dari `.env.production` atau environment.

## Persyaratan Server

Rekomendasi minimum sekolah kecil/menengah:

- Ubuntu Server 24.04 LTS atau versi Ubuntu yang masih didukung Docker Engine.
- 2 vCPU.
- RAM 4 GB minimum; 8 GB lebih nyaman bila server juga menjalankan layanan lain.
- SSD 40 GB atau lebih, disesuaikan jumlah file materi/tugas/selfie.
- Domain/subdomain yang sudah diarahkan ke IP server.
- Port 80 dan 443 dapat diakses.
- SSH dengan akun sudo.

## Instalasi Otomatis

Upload/extract folder ini ke server, misalnya:

```bash
sudo mkdir -p /opt/appleedu
sudo chown -R $USER:$USER /opt/appleedu
cd /opt/appleedu
```

Pastikan file paket berada di folder tersebut, lalu:

```bash
chmod +x install-vps.sh scripts/*.sh docker/php/entrypoint.sh
./install-vps.sh appleedu.id admin@appleedu.id
```

Domain yang diberikan adalah **root domain tenant**: portal superadmin tersedia
di `https://<root-domain>/superadmin/login` dan di
`https://admin.<root-domain>/superadmin/login`; sekolah memakai
`https://{subdomain}.appleedu.id/login`. Kedua host superadmin harus tercantum
di `TENANCY_CENTRAL_DOMAINS` dan diarahkan ke frontend/backend aplikasi yang sama.
Installer menyiapkan host `admin.<root-domain>` sebagai portal superadmin serta
memasang HTTPS pada root, host admin, dan wildcard tenant. A/AAAA root serta
wildcard `*.<root-domain>` harus mengarah ke VPS. Saat `INSTALL_SSL=true`,
installer meminta Cloudflare API Token dengan izin `Zone:DNS:Edit` yang dibatasi
ke zona domain tersebut, menyimpannya di `/etc/letsencrypt/cloudflare.ini`
(root-owned, mode `600`), lalu meminta sertifikat DNS-01 untuk root,
`*.<root-domain>`, dan `admin.<root-domain>`. Jika menggunakan DNS provider
selain Cloudflare, pasang plugin Certbot provider tersebut dan sesuaikan langkah
DNS-01 serta lokasi kredensial sebelum instalasi.

## Staging pada VPS yang Juga Menjalankan appleEdu Production

Jika staging harus berbagi VPS dengan deployment lain, **jangan jalankan**
`install-vps.sh` dan jangan gunakan `docker-compose.production.yml` untuk
staging. Staging memakai proyek Compose `appleedu-staging`, database/Redis/
storage/volume tersendiri, dan hanya bind ke `127.0.0.1:8086`; Nginx host
memiliki site terpisah untuk `demo.appleedu.id`. Konfigurasi ini tidak
menghentikan atau mengubah deployment `appleedu.id`.

Sebelum deploy, pastikan artefak kode yang akan diunggah sudah ditinjau dan
termasuk file `docker-compose.staging.yml`, `.env.staging.example`, dan
`docker/nginx-staging.conf.template`. Unggah salinan kode ke direktori baru
`/opt/appleedu-staging`; jangan menimpa `/opt/appleedu` atau
`/opt/edunova`. Buat konfigurasi rahasia hanya di VPS:

```bash
cd /opt/appleedu-staging
cp .env.staging.example .env.staging
sed -i "s|^APP_KEY=.*|APP_KEY=base64:$(openssl rand -base64 32 | tr -d '\n')|" .env.staging
sed -i "s|^DB_PASSWORD=.*|DB_PASSWORD=$(openssl rand -hex 32)|" .env.staging
sed -i "s|^REDIS_PASSWORD=.*|REDIS_PASSWORD=$(openssl rand -hex 32)|" .env.staging
chmod 600 .env.staging
```

Jangan salin `.env.production` ke staging. Periksa konfigurasi lalu build hanya
image staging:

```bash
docker compose -p appleedu-staging --env-file .env.staging \
  -f docker-compose.staging.yml config --quiet
docker compose -p appleedu-staging --env-file .env.staging \
  -f docker-compose.staging.yml build
docker compose -p appleedu-staging --env-file .env.staging \
  -f docker-compose.staging.yml up -d db redis
docker compose -p appleedu-staging --env-file .env.staging \
  -f docker-compose.staging.yml run --rm backend php artisan migrate --force
docker compose -p appleedu-staging --env-file .env.staging \
  -f docker-compose.staging.yml run --rm backend \
  php artisan db:seed --class="Database\Seeders\CentralDatabaseSeeder" --force
docker compose -p appleedu-staging --env-file .env.staging \
  -f docker-compose.staging.yml run --rm backend php artisan appleedu:superadmin:create
docker compose -p appleedu-staging --env-file .env.staging \
  -f docker-compose.staging.yml up -d
```

Untuk TLS, siapkan Cloudflare API Token dengan izin `Zone:DNS:Edit` terbatas
hanya pada zona `appleedu.id`. Simpan token secara manual pada VPS, jangan
menaruhnya pada perintah shell, chat, atau repository:

```bash
sudo install -o root -g root -m 600 /dev/null /etc/letsencrypt/cloudflare-demo.ini
sudo nano /etc/letsencrypt/cloudflare-demo.ini
```

Isi file dengan `dns_cloudflare_api_token = <token>`, simpan, lalu pastikan
permission tetap `600`. Pasang plugin dan minta sertifikat khusus staging
(Cloudflare DNS-01 tidak memerlukan port 80 untuk validasi):

```bash
sudo apt-get update
sudo apt-get install -y certbot python3-certbot-dns-cloudflare
sudo certbot certonly --dns-cloudflare \
  --dns-cloudflare-credentials /etc/letsencrypt/cloudflare-demo.ini \
  --dns-cloudflare-propagation-seconds 60 \
  --cert-name demo.appleedu.id \
  -d demo.appleedu.id -d '*.demo.appleedu.id' \
  --non-interactive --agree-tos -m admin@appleedu.id
```

Pasang site Nginx staging terpisah dan uji sebelum reload:

```bash
sudo cp docker/nginx-staging.conf.template /etc/nginx/sites-available/appleedu-staging
sudo ln -sfn /etc/nginx/sites-available/appleedu-staging /etc/nginx/sites-enabled/appleedu-staging
sudo nginx -t
sudo systemctl reload nginx
```

Jika hook global Certbot `reload-nginx` belum tersedia, pasang hook deploy
graceful satu kali:

```bash
sudo install -d -o root -g root -m 755 /etc/letsencrypt/renewal-hooks/deploy
sudo tee /etc/letsencrypt/renewal-hooks/deploy/reload-nginx >/dev/null <<'HOOK'
#!/bin/sh
set -eu
/usr/sbin/nginx -t
/bin/systemctl reload nginx
HOOK
sudo chmod 755 /etc/letsencrypt/renewal-hooks/deploy/reload-nginx
sudo systemctl enable --now certbot.timer
sudo certbot renew --dry-run
```

Validasi layanan tanpa mengubah deployment production:

```bash
docker compose -p appleedu-staging --env-file .env.staging \
  -f docker-compose.staging.yml ps
curl -fsS https://demo.appleedu.id/api/v1/health
```

Untuk memasang file uji portal admin, guru, dan murid pada satu tenant staging:

```bash
docker compose -p appleedu-staging --env-file .env.staging \
  -f docker-compose.staging.yml exec backend \
  php artisan tenants:seed-demo-files pratama.demo.appleedu.id
```

Perintah ini membuat kelas khusus DEMO beserta akun guru dan murid demo jika
belum tersedia, lalu memasang materi file, lampiran tugas, dan contoh jawaban
pada tenant yang domainnya disebutkan. Password sementara akun yang baru dibuat
ditampilkan satu kali di output; simpan dengan aman sebelum menutup terminal.
Menjalankan ulang perintah tidak mengganti password atau menampilkan ulang
kredensial. File dapat diakses oleh admin tenant, guru demo, dan murid demo
sesuai aturan akses portal. Jalankan hanya pada tenant staging yang dimaksud.

Untuk mengisi data master akademik dan aktivitas portal guru (kelas digital,
materi, tugas, kuis beserta soal dan hasil, absensi, serta penilaian), jalankan
perintah berikut setelah `seed-demo-files` berhasil:

```bash
docker compose -p appleedu-staging --env-file .env.staging \
  -f docker-compose.staging.yml exec backend \
  php artisan tenants:seed-demo-portal pratama.demo.appleedu.id
```

Perintah ini menambah data bertanda DEMO untuk tahun ajaran/semester, program
keahlian, mata pelajaran, kelas, profil dan pendaftaran murid, penugasan guru,
serta aktivitas kelas. Aman dijalankan ulang; password sementara untuk akun
murid demo yang baru dibuat hanya muncul pada eksekusi pertama. Simpan password
tersebut dengan aman. Kalender belajar mengambil agenda dari tenggat tugas dan
kuis, sehingga data bertanggal dari perintah ini akan tampil di kalender guru
dan murid. Tidak ada entitas acara kalender terpisah pada aplikasi saat ini.

Jangan jalankan `docker compose down -v` atau menghapus volume kecuali memang
sedang membuang staging. Untuk menghentikan container staging tanpa menghapus
datanya, gunakan `docker compose ... stop`; proyek production dan volumenya
tidak ikut terkena.

Script akan:

1. memasang dependensi sistem,
2. memasang Docker Engine + Compose plugin bila belum ada,
3. membuat `.env.production` dengan password database/Redis dan APP_KEY acak,
4. build image frontend/backend,
5. menjalankan migration,
6. menjalankan container production,
7. membuat Nginx reverse proxy,
8. meminta sertifikat wildcard DNS-01 dan mengaktifkan konfigurasi HTTPS Nginx,
9. menampilkan status akhir.

## Administrator Pertama

Production tidak memasang akun demo secara default. Setelah instalasi, buat
superadmin pusat:

```bash
./scripts/create-admin.sh
```

Masukkan nama, email, dan password superadmin. Setelah login ke portal pusat,
daftarkan sekolah dari menu Tenants; provisioning membuat database tenant,
subdomain, paket trial, dan akun admin sekolah. Form pendaftaran meminta
username serta password awal admin (minimal 12 karakter). Password tidak
dikirim kembali oleh API dan tidak dapat dibaca dari sistem setelah dibuat.
Menu sekolah juga menyediakan tindakan **Reset password admin** untuk
menetapkan password baru yang telah dikonfirmasi. Password baru tidak
dikembalikan oleh API reset.

### Memindahkan Data Sekolah Lama ke Tenant

Jika server sebelumnya memakai satu database sekolah sebelum multitenant,
cadangkan database terlebih dahulu. Jalankan pratinjau untuk memastikan koneksi
pusat memang berisi data sekolah lama dan tenant tujuan benar:

```bash
docker compose --env-file .env.production -f docker-compose.production.yml \
  run --rm backend php artisan tenants:import-legacy yan --dry-run
```

Jika jumlah tabel dan baris sesuai, jalankan impor. Perintah ini mengganti data
operasional pada tenant `yan` dengan data sekolah lama, tetapi mempertahankan
kredensial admin tenant yang dibuat saat provisioning:

```bash
docker compose --env-file .env.production -f docker-compose.production.yml \
  run --rm backend php artisan tenants:import-legacy yan
```

Sumber default adalah koneksi database pusat. Gunakan `--source=<nama-koneksi>`
jika database lama berada pada koneksi lain. Impor ditolak bila sumber tidak
memiliki tepat satu sekolah atau skemanya belum cocok. Perintah ini hanya
menyentuh database tenant yang dipilih; tenant lain dan data metadata pusat
tidak diubah. Setelah impor, masuk kembali ke portal `yan` dan verifikasi daftar
siswa, guru, kelas, serta data akademik.

Cookie sesi tenant harus tetap host-only: jangan mengatur `SESSION_DOMAIN` ke
domain root atau domain induk bersama. Aplikasi menggunakan nama cookie sesi
baru secara default agar cookie bersama versi lama tidak dipakai lagi; pengguna
perlu login kembali setelah pembaruan.

## Backup

```bash
./scripts/backup.sh
```

Output:

```text
backups/YYYYMMDD-HHMMSS/
  database.sql.gz
  tenants.tsv
  tenants/<tenant-id>.dump
  storage-app.tar.gz
  env.production
  SHA256SUMS
```

Backup menjalankan maintenance mode selama snapshot, mendump database pusat dan
setiap database tenant yang tercatat, serta mengarsipkan seluruh
`storage/app` (termasuk berkas tenant). Jika proses gagal, backup parsial
dihapus dan aplikasi dikembalikan dari maintenance mode bila backend masih
tersedia. Proses queue worker atau scheduler eksternal harus dihentikan oleh
operator selama backup agar tidak menulis data saat snapshot.

Folder backup mengandung data sekolah dan secret environment. Batasi izin
aksesnya, salin ke media/server lain yang terlindungi, dan uji checksum serta
restore lengkap pada staging secara berkala.
Backup versi lama yang hanya memuat `database.sql.gz` tidak memiliki dump
database tenant; skrip restore menolaknya agar tidak menghasilkan pemulihan
yang tampak berhasil tetapi kehilangan data sekolah.

## Uji Disaster Recovery

Jalankan hanya pada staging/clone yang terisolasi, bukan production. Skrip membaca
database sumber, membuat dump PostgreSQL format custom, mengarsipkan
`storage/app`, menghapus dan membuat ulang **hanya** database uji bernama dengan
akhiran `_dr_test` atau `_restore_test`, lalu memulihkan dump ke sana. Ia
membandingkan tabel dan jumlah baris setiap tabel, membandingkan checksum seluruh
berkas, memeriksa akses baca/tulis/traverse pengguna `www-data`, dan menghapus
database uji serta artefak temporer sesudah selesai. Sumber dan storage sumber
tidak diubah.

Hentikan antrean pekerjaan dan scheduler, aktifkan maintenance mode pada staging,
lalu jalankan dari root paket (ubah nama database uji bila diperlukan):

```bash
DR_ENVIRONMENT=staging \
DR_SOURCE_DB="$(grep '^DB_DATABASE=' .env.production | cut -d= -f2-)" \
DR_TEST_DB=appleedu_dr_test \
DR_CONFIRM_QUIESCED=YES \
./scripts/test-disaster-recovery.sh
```

Ketik konfirmasi `RESET appleedu_dr_test` saat diminta. Pastikan akun database
memiliki hak membuat dan menghapus database. Skrip menyimpan dump sementara
secara lokal dengan permission terbatas; pastikan ruang disk cukup dan staging
tidak menerima perubahan data selama pengujian.

## Restore

```bash
./scripts/restore.sh backups/20260811-120000
```

Restore memverifikasi `SHA256SUMS`, meminta kata konfirmasi `RESTORE`, lalu
menimpa database pusat, membuat ulang seluruh database tenant dari dump, serta
mengganti isi `storage/app`. Akun database harus memiliki hak `CREATEDB` untuk
membuat ulang database tenant. Restore tidak menjalankan migration otomatis:
gunakan prosedur upgrade terpisah setelah memastikan snapshot dan versi aplikasi
sesuai. Selalu lakukan restore awal di staging/clone, bukan pada production.

## Update Source

Setelah mengganti source dengan build appleEdu yang lebih baru, script mengaktifkan
maintenance, membuat backup lengkap, dan menjaga maintenance aktif selama image
dibangun serta migration central/tenant berjalan. Bila update gagal, script
mencoba mengembalikan aplikasi dari maintenance mode. Tetap verifikasi health
check dan lakukan smoke test sesudah update:

```bash
./scripts/update.sh
```

Backup lengkap dibuat sebelum rebuild/migration.

## Demo Lokal

Seeder demo dijalankan pada database lokal yang boleh di-reset. Jangan gunakan `migrate:fresh` pada database yang berisi data. Siapkan central
database development kosong, lalu:

```powershell
Set-Location source\backend
if (!(Test-Path .env)) { Copy-Item .env.example .env }
# Set APP_ENV=local, APP_DEBUG=true, APP_URL=http://localhost:8000,
# SESSION_DOMAIN=, SESSION_SECURE_COOKIE=false, and CORS_ALLOWED_ORIGINS=http://localhost:5173.
# Set DB_CONNECTION and DB_* in .env to a disposable local database.
php artisan key:generate
php artisan migrate
php artisan db:seed --class="Database\Seeders\CentralDatabaseSeeder"
php artisan appleedu:superadmin:create
php artisan serve
```

Di terminal lain:

```powershell
Set-Location source\frontend
npm install
npm run dev
```

Buka `http://localhost:5173`, masuk sebagai superadmin, lalu daftarkan tenant uji.
Untuk domain tenant lokal, akses `{subdomain}.localhost:5173`; browser dan backend
harus dapat mengakses wildcard `.localhost`.

## Migrasi Tenant dan Uji

Setelah update aplikasi, jalankan migrasi central dan seluruh database tenant:

```bash
docker compose --env-file .env.production -f docker-compose.production.yml run --rm backend php artisan migrate --force
docker compose --env-file .env.production -f docker-compose.production.yml run --rm backend php artisan tenants:migrate --force
```

Untuk VPS staging kosong, jalankan perintah yang sama setelah container database
sehat, seed paket central sekali dengan
`php artisan db:seed --class="Database\Seeders\CentralDatabaseSeeder" --force`,
lalu buat akun platform dengan `php artisan appleedu:superadmin:create`.
Pastikan user PostgreSQL memiliki izin `CREATEDB` agar provisioning dapat membuat
database tenant. Jalankan suite backend dari source dengan `php artisan test`.

Data operasional dari instalasi single-database sebelumnya **tidak dipindahkan
otomatis** ke database tenant. Backup, pemetaan sekolah/domain, dan migrasi data
lama harus diuji terpisah pada clone staging sebelum cutover.

## Status dan Log

```bash
./scripts/status.sh
./scripts/logs.sh backend
./scripts/logs.sh frontend
./scripts/logs.sh db
./scripts/logs.sh redis
```

## Health Check

Internal host:

```bash
curl http://127.0.0.1:8080/api/v1/health
```

Expected:

```json
{"status":"ok","service":"appleEdu API","version":"1.0.0","phase":10}
```

## Catatan SSL

Installer mengaktifkan DNS-01 Cloudflare dan menyimpan token di luar repository.
Sertifikat mencakup root, portal admin, serta `*.<root-domain>` dan digunakan
oleh kedua server block Nginx. Hook deploy menjalankan `nginx -t` lalu reload
graceful setelah renewal; systemd timer Certbot diaktifkan otomatis. Verifikasi:

```bash
sudo certbot renew --dry-run
sudo nginx -t
sudo systemctl status certbot.timer
```

## Audit Worktree dan Persiapan Rilis

Sebelum staging, review seluruh perubahan tanpa menghapus atau menimpa perubahan
lokal yang belum dipahami:

```bash
git status --short --untracked-files=all
git diff --stat
git diff --find-renames --summary
git diff --check
git ls-files --deleted
git status --short --untracked-files=all | grep -Ei '(^|/)\.env($|\.)|storage/|node_modules|vendor/|(^|/)(dist|build)/|test_full|testlog|\.sqlite|\.dump|\.sql\.gz'
if git diff --cached --name-only | grep -E '(^|/)\.env($|\.)' | grep -Ev '\.env(\..*)?\.example$'; then
  echo "ERROR: Environment file staged; remove it before committing."
  exit 1
else
  echo "OK: no real environment file is staged."
fi
```

Output inventaris file harus ditinjau manual; contoh `.env.example` dan dokumentasi
tidak boleh keliru dianggap sebagai secret. Pastikan file environment nyata,
backup, upload, hasil build, dan log lokal tidak masuk staging. Jika tersedia,
jalankan pemindai secret pada working tree dan staged diff:

```bash
gitleaks dir --redact .
```

Tinjau relokasi migration secara terpisah sebelum commit:

```bash
git add -A -- source/backend/database/migrations
git diff --cached --summary --find-renames -- source/backend/database/migrations
git diff --cached --name-status --find-renames -- source/backend/database/migrations
```

Pastikan migration central tetap di `database/migrations/` dan migration tenant
berada di `database/migrations/tenant/`; periksa pasangan delete/add sebagai
rename, bukan kehilangan file. Untuk staging modular, gunakan `git add -p` pada
perubahan aplikasi, atau pilih path yang koheren satu per satu, misalnya:

```bash
git add .dockerignore docker/nginx-host.conf.template docker/nginx-host-ssl.conf.template \
  docker/php/Dockerfile.production docker/frontend/Dockerfile.production \
  install-vps.sh scripts/backup.sh scripts/restore.sh scripts/update.sh \
  scripts/test-disaster-recovery.sh README_GO_LIVE.md DEPLOYMENT_CHECKLIST.md
git diff --cached --check
git diff --cached --stat
git diff --cached
git commit -m "chore(ops): add disaster-recovery and wildcard TLS checks" \
  -m "Co-authored-by: Copilot <223556219+Copilot@users.noreply.github.com>"
```

Jangan gunakan `git add .` sebelum inventaris file untracked ditinjau. Stage
kelompok backend/migration dan frontend secara terpisah (gunakan `git add -p`
agar perubahan lama dalam file yang sama tidak ikut), jalankan tes relevan,
lalu buat commit kecil dengan pesan yang menjelaskan satu tujuan dan trailer
co-author yang sama. Sebelum
membuat tag, pastikan diff bersih, tidak ada file untracked, dan branch yang
ditag adalah commit yang sudah tervalidasi:

```bash
git diff --quiet
git diff --cached --quiet
test -z "$(git status --porcelain --untracked-files=all)"
git log -1 --oneline
git tag -a v1.0.1-rc.1 -m "appleEdu staging release candidate"
git show --stat --oneline --decorate v1.0.1-rc.1
```

## Keamanan Production

- Jangan upload `.env.production` ke repository publik.
- Jangan gunakan `INSTALL_DEMO_DATA=true` di server resmi.
- Ganti password administrator secara berkala sesuai kebijakan sekolah.
- Simpan backup di media/server kedua.
- Batasi SSH dan gunakan firewall server/provider.
- Lakukan update OS dan Docker secara berkala.

Lihat `docs/Manual_Book_EduNova_V1.0_Stable.pdf` untuk panduan penggunaan
fitur umum dan instalasi. Panduan khusus Portal Superadmin, pendaftaran tenant,
dan langkah tenant sampai go-live tersedia pada
[`docs/Manual_Book_Superadmin_Tenant_GoLive.md`](docs/Manual_Book_Superadmin_Tenant_GoLive.md).
