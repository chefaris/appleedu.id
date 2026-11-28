# appleEdu V1.0 Stable — Validation Report

Tanggal validasi: 3 Oktober 2026

## Hasil Validasi Perubahan

- Frontend production build: **PASS** — `npm run build` (TypeScript dan Vite/PWA).
- Authentication feature tests: **PASS** — 6 tests, mencakup login username/email tanpa pemilih role dan alias `super_admin`.
- Demo seeder feature test: **PASS** — 23 assertions untuk akun, akademik, materi, kuis, nilai, pengumuman, dan presensi.
- Migration dan seeder end-to-end: **PASS** — `migrate:fresh --seed` pada SQLite in-memory.
- Composer manifest/lock: **PASS** — `composer validate --no-check-publish`.
- PHPUnit default menggunakan SQLite in-memory agar tes tidak menyentuh database lokal.

## Production Configuration

- `APP_ENV=production`, `APP_DEBUG=false`.
- Session dan cache menggunakan Redis.
- Redis menggunakan password dan tidak dipublish ke host.
- PostgreSQL tidak dipublish ke internet.
- Frontend container hanya bind ke `127.0.0.1` dan dipublikasikan melalui Nginx host.
- HTTPS automation melalui Certbot.
- PHP OPcache aktif.
- Password awal siswa/guru wajib diisi minimal 10 karakter pada source final.
- Demo seeder tidak dijalankan secara default pada server production.
- Backup memiliki checksum SHA-256 dan restore meminta konfirmasi eksplisit.

## Batas Validasi

Docker image production dan migrasi pada MySQL lokal tidak dijalankan. Jalankan deployment check pada environment yang sesuai sebelum rilis.
