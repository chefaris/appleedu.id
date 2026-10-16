# appleEdu V1.0 Stable — Go-Live Checklist

## Sebelum Instalasi
- [ ] VPS/server Ubuntu tersedia dan bisa SSH.
- [ ] Root domain central dan wildcard `*.root-domain` mengarah ke IP server.
- [ ] Untuk staging bersama production, gunakan `docker-compose.staging.yml`, env terpisah, port `8086`, dan volume dengan prefix `appleedu_staging_`.
- [ ] Pastikan port `8086` kosong dan Nginx site staging hanya menangani domain `demo.appleedu.id` sebelum diaktifkan.
- [ ] Kode staging ditempatkan di `/opt/appleedu-staging`; direktori deployment `/opt/appleedu` dan `/opt/edunova` tidak ditimpa.
- [ ] Port 80 dan 443 terbuka.
- [ ] `APP_PORT` tidak sedang listen dan tidak menjadi upstream Nginx site lain; pada VPS bersama, tetapkan port loopback kosong di `.env.production` sebelum installer dijalankan.
- [ ] Backup server lama tersedia jika ini migrasi.

## Instalasi
- [ ] `.env.production` dibuat dan permission `600`.
- [ ] Cookie sesi tenant host-only; `SESSION_DOMAIN` tidak menunjuk domain induk bersama.
- [ ] `TENANCY_CENTRAL_DOMAINS` mencakup host portal superadmin yang digunakan (misalnya `admin.appleedu.id`).
- [ ] `docker compose ... config` valid.
- [ ] Backend dan frontend production images berhasil dibangun dari lockfile.
- [ ] Pemeriksaan image memastikan tidak ada file `.env`, cache konfigurasi, log test, atau upload lokal.
- [ ] PostgreSQL healthy.
- [ ] Redis healthy.
- [ ] Backend healthy.
- [ ] Frontend berjalan di localhost port 8080.
- [ ] Migration selesai tanpa error.
- [ ] Administrator pertama dibuat.
- [ ] Paket subscription central tersedia.
- [ ] Hak PostgreSQL `CREATEDB` telah diverifikasi oleh akun aplikasi.
- [ ] Sertifikat TLS mencakup root domain, `admin` portal superadmin, dan wildcard tenant.
- [ ] Token DNS provider dibatasi hanya untuk pengelolaan DNS zona domain dan disimpan di luar repository dengan permission `600`.
- [ ] Renewal hook menguji konfigurasi Nginx lalu melakukan graceful reload setelah sertifikat diperbarui.
- [ ] `certbot renew --dry-run` berhasil.
- [ ] Dua tenant staging berhasil diprovision dan login pada subdomain masing-masing.
- [ ] Akses silang data dan file tenant ditolak.

## Web & HTTPS
- [ ] Nginx `nginx -t` valid.
- [ ] Domain central membuka portal superadmin.
- [ ] Portal sekolah membuka login tenant pada domain sekolah masing-masing.
- [ ] Jika digunakan, `admin.appleedu.id/superadmin/login` hanya membuka login superadmin.
- [ ] Sertifikat HTTPS aktif.
- [ ] HTTP redirect ke HTTPS.
- [ ] `certbot renew --dry-run` berhasil.

## Uji Fitur
- [ ] Login Admin.
- [ ] Master akademik.
- [ ] Login Guru.
- [ ] Kelas Digital.
- [ ] Materi.
- [ ] Tugas dan submission.
- [ ] Quiz dan ujian.
- [ ] Gradebook.
- [ ] Komunikasi.
- [ ] Dynamic QR attendance.
- [ ] Login Siswa.
- [ ] Scan QR kamera via HTTPS.
- [ ] GPS/selfie (jika digunakan).
- [ ] PWA dapat di-install.
- [ ] Status trial/active/grace/expired/suspended dan kuota telah diuji.

## Operasional
- [ ] `scripts/backup.sh` berhasil.
- [ ] Backup disalin ke media kedua.
- [ ] Backup berisi database pusat, dump seluruh tenant, manifest tenant, dan seluruh `storage/app`.
- [ ] Queue worker dan scheduler eksternal dihentikan selama backup.
- [ ] Checksum backup diverifikasi.
- [ ] Restore database pusat, semua tenant, dan file diuji pada server staging/clone.
- [ ] `DR_ENVIRONMENT=staging DR_SOURCE_DB=<source> DR_TEST_DB=<name>_dr_test DR_CONFIRM_QUIESCED=YES ./scripts/test-disaster-recovery.sh` berhasil di staging.
- [ ] Uji pemulihan membuktikan jumlah tabel/baris sama, checksum file cocok, akses `www-data` valid, dan database/artefak uji terhapus setelah tes.
- [ ] Login dan pemeriksaan silang tenant berhasil setelah restore staging.
- [ ] Administrator server mengetahui `scripts/status.sh` dan `scripts/logs.sh`.
- [ ] Manual Book diberikan ke operator/guru.
