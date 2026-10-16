# appleEdu V1.0 Stable — Validation Report

Tanggal validasi: 15 Oktober 2026

## Hasil Validasi

- Backend feature suite: **PASS** — 37 tests, 285 assertions, SQLite in-memory.
- Frontend production build: **PASS** — TypeScript, Vite, dan PWA service worker.
- Production Docker images: **PASS** — backend dan frontend berhasil dibangun; backend image tidak berisi direktori `tests`.
- Compose production configuration: **PASS** — `docker compose --env-file .env.production.example -f docker-compose.production.yml config --quiet`.
- Shared-host port check: **PASS** — installer membaca `APP_PORT` dari environment atau `.env.production`, memeriksa listener dan upstream Nginx lain; Compose mengonfirmasi override `8081` hanya bind ke `127.0.0.1`.
- Deployment shell syntax: **PASS** — installer, operasi backup/restore/update, dan disaster-recovery test script diperiksa dengan Bash 5.2.
- Composer validation: **PASS** — lockfile sinkron dengan manifest. Composer memberi warning bahwa versi `stancl/tenancy` dipatok persis; ini tidak mengubah lockfile dan dipertahankan untuk reproducibility.
- Composer security audit: **PASS** — tidak ada advisories.
- Production npm dependency audit: **PASS** — tidak ada vulnerabilities.
- `git diff --check`: **PASS** — tidak ada whitespace errors.

## Pemeriksaan Konfigurasi

- Environment production menggunakan `APP_DEBUG=false`; installer menghasilkan APP_KEY dan password database/Redis acak serta membatasi `.env.production` ke permission `600`.
- PostgreSQL dan Redis tidak dipublish ke host; frontend hanya bind ke `127.0.0.1`.
- Sesi tenant tetap host-only; Sanctum wildcard subdomain dicocokkan oleh wildcard matcher framework.
- Seeder production tidak membuat akun superadmin default. Akun pertama dibuat lewat prompt dan membutuhkan password minimal 14 karakter.
- Image production tidak membawa `.env`, cache PHP, log runtime, atau source test.
- Installer mempertahankan default Nginx site yang sudah ada; Compose project di template konsisten memakai nama `edunova`.

## Belum Terverifikasi / Blocker Rilis

- Belum ada deployment staging yang berjalan. Pada VPS saat audit, `demo.appleedu.id` menampilkan UI tetapi `/api/v1/health` mengembalikan HTTP 502; `/opt/appleedu-staging` dan `.env.staging` tidak ada, serta port 8086 tidak listening.
- VPS target adalah host bersama yang menjalankan Coolify dan beberapa vhost. Jangan jalankan installer production di sana sebelum project/volume/port/Nginx ownership ditinjau; Compose production repo memakai project `edunova`, fixed volume names, dan host port 8080.
- Smoke test login publik, provisioning dua tenant, TLS renewal, backup, dan restore belum dijalankan pada staging.
- `SHA256SUMS` diregenerasi dan diverifikasi terhadap file release yang ada setelah audit.

Status: **repo telah lulus validasi lokal utama, tetapi belum production-ready untuk go-live sampai staging sehat dan backup/restore serta domain/TLS diverifikasi pada VPS.**
