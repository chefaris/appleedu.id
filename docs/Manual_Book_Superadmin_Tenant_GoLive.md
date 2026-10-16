# Manual Book Portal Superadmin appleEdu

Panduan operator untuk mengelola platform, mendaftarkan tenant sekolah, dan
menyiapkan tenant sampai siap digunakan secara resmi (go-live).

> **Penting:** Portal Superadmin mengelola data platform dan provisioning
tenant. Portal ini tidak menggantikan konfigurasi VPS, DNS, Nginx, sertifikat
HTTPS, backup, atau verifikasi operasional. Jangan menyatakan tenant production
go-live hanya karena formulir pendaftaran berhasil.

## Daftar Isi

1. [Ruang lingkup dan istilah](#1-ruang-lingkup-dan-istilah)
2. [Akses Portal Superadmin](#2-akses-portal-superadmin)
3. [Mengenal menu dan ringkasan](#3-mengenal-menu-dan-ringkasan)
4. [Mengelola paket](#4-mengelola-paket)
5. [Mendaftarkan tenant](#5-mendaftarkan-tenant)
6. [Mengelola tenant dan billing](#6-mengelola-tenant-dan-billing)
7. [Langkah detail tenant sampai go-live](#7-langkah-detail-tenant-sampai-go-live)
8. [Pemeriksaan setelah go-live](#8-pemeriksaan-setelah-go-live)
9. [Pemecahan masalah](#9-pemecahan-masalah)
10. [Keamanan dan praktik operasional](#10-keamanan-dan-praktik-operasional)

## 1. Ruang Lingkup dan Istilah

- **Superadmin**: operator appleEdu yang mengelola platform dari control plane
  pusat.
- **Tenant**: satu sekolah beserta database, pengguna, file, dan konfigurasi
  akademiknya yang terisolasi dari sekolah lain.
- **Subdomain tenant**: alamat sekolah di bawah root domain platform, misalnya
  `sekolahcontoh.appleedu.id`.
- **Provisioning**: pembuatan tenant, database sekolah, skema tabel, data dasar,
  akun admin sekolah, domain, dan subscription awal.
- **Go-live**: tenant telah dipersiapkan secara operasional, dapat diakses
  dengan aman melalui HTTPS, admin sekolah berhasil login, dan pemilik sekolah
  telah memeriksa data serta alur yang akan dipakai.

Portal mendukung tenant di bawah root domain yang dikonfigurasi untuk platform.
Pendaftaran di portal tidak membuat DNS publik atau sertifikat TLS per tenant.
Instalasi platform harus lebih dahulu menyiapkan DNS wildcard dan HTTPS
wildcard. Domain kustom sekolah di luar root domain tidak diatur melalui form
tenant ini.

## 2. Akses Portal Superadmin

Alamat portal ditentukan oleh konfigurasi instalasi:

- `https://admin.<root-domain>/superadmin/login`, atau
- `https://<root-domain>/superadmin/login`.

Contoh jika root domain platform adalah `appleedu.id`:
`https://admin.appleedu.id/superadmin/login`.

Masuk menggunakan akun **superadmin pusat**, bukan akun admin sekolah. Akun
superadmin pertama dibuat oleh operator server melalui `scripts/create-admin.sh`
setelah instalasi. Bila sesi sudah tidak diperlukan, pilih **Keluar**. Pada
perangkat bersama, jangan menyimpan password di browser.

## 3. Mengenal Menu dan Ringkasan

Menu utama berada di sisi kiri pada desktop atau di bar menu atas pada layar
kecil. Tombol **Refresh** memuat ulang data dari server.

### Ringkasan

Kartu ringkasan menyediakan akses cepat ke:

- jumlah tenant terdaftar;
- tenant dengan status aktif atau trial;
- tenant yang renewal-nya jatuh tempo dalam 30 hari;
- billing yang telah kedaluwarsa;
- estimasi billing tahunan aktif; dan
- jumlah paket aktif.

Nilai billing tahunan merupakan estimasi harga paket tenant aktif, bukan catatan
pembayaran yang sudah diterima. Portal ini tidak menggantikan invoice,
payment-gateway, atau rekonsiliasi pembayaran.

### Sekolah & subdomain

Menu ini memuat formulir pendaftaran dan daftar tenant. Daftar dapat dicari
berdasarkan nama, subdomain, atau kode sekolah, lalu difilter berdasarkan
status atau paket. Gunakan navigasi halaman untuk melihat daftar selanjutnya.

### Masa trial, Akan kedaluwarsa, dan Kedaluwarsa

Menu-menu ini adalah tampilan terfilter untuk membantu tindak lanjut. **Akan
kedaluwarsa** berarti akhir subscription berada dalam 30 hari ke depan.
Pemeriksaan status billing harus tetap melihat tanggal berakhir dan masa
toleransi pada baris tenant.

### Billing & langganan

Menu ini menampilkan daftar tenant untuk pemeriksaan paket, tanggal mulai dan
akhir subscription, akhir grace period, status billing, serta status tenant.
Perubahan paket/tanggal disimpan melalui tombol **Simpan** pada baris tenant.

### Paket kustom

Menu ini membuat, mengubah, mengaktifkan, atau menonaktifkan paket. Paket yang
sudah dipakai tenant tidak dihapus; nonaktifkan agar paket itu tidak tersedia
untuk tenant baru. Paket nonaktif yang sedang dipakai dapat tetap dipertahankan
oleh tenant tersebut.

## 4. Mengelola Paket

Sebelum mendaftarkan sekolah, pastikan ada paket aktif yang cocok dengan
kebutuhan dan kesepakatan komersial.

Untuk membuat paket:

1. Buka **Paket kustom**.
2. Isi **Kode paket** yang unik, menggunakan huruf, angka, garis bawah, atau
   tanda hubung, misalnya `school-plus`.
3. Isi **Nama paket** yang mudah dikenali, misalnya `School Plus`.
4. Tetapkan **Maks. siswa**.
5. Tetapkan kuota **Penyimpanan (GB)**.
6. Tetapkan batas **CBT bersamaan**.
7. Isi **Harga per tahun (IDR)** sesuai kontrak.
8. Isi daftar **Fitur** opsional, dipisahkan koma, misalnya
   `attendance, gradebook`.
9. Pilih **Buat paket**. Paket baru akan aktif dan dapat dipilih saat
   mendaftarkan tenant.

Pilih **Ubah paket** untuk memperbarui paket yang sudah ada. Perubahan kapasitas
atau harga perlu dikonfirmasi dengan pemilik layanan/kontrak terlebih dahulu.
Pilih **Nonaktifkan** untuk mencegah pemilihan paket pada sekolah baru tanpa
menghapus relasi billing tenant lama.

## 5. Mendaftarkan Tenant

### 5.1 Persiapan sebelum membuka form

Kumpulkan informasi yang telah disetujui:

- nama resmi sekolah;
- subdomain yang diinginkan dan belum dipakai;
- kode sekolah (opsional, maksimum 30 karakter);
- nama, email, dan username admin sekolah;
- password awal admin sekolah dan konfirmasinya; serta
- paket awal yang disepakati.

Sebelum mendaftarkan tenant production, konfirmasikan juga bahwa root domain,
DNS wildcard, Nginx, HTTPS, database pusat, Redis, dan provisioning tenant
berfungsi. Detail pemeriksaan go-live ada di bagian 7.

### 5.2 Mengisi form

1. Buka **Sekolah & subdomain** atau pilih **Daftarkan sekolah** dari Ringkasan.
2. Isi **Nama sekolah**.
3. Isi **Subdomain** dengan huruf kecil, angka, dan tanda hubung. Panjang
   2–50 karakter; tanda hubung tidak boleh menjadi karakter pertama/terakhir.
   Jangan menambahkan root domain karena portal akan menambahkannya.
4. Catat alamat lengkap yang tampil, yaitu
   `<subdomain>.<root-domain>`.
5. Isi **Kode sekolah** bila sekolah telah memiliki kode internal.
6. Isi nama dan email admin sekolah.
7. Tentukan username admin. Username menerima huruf, angka, `_`, dan `-`.
8. Buat password awal sedikitnya 12 karakter dan masukkan kembali pada
   konfirmasi. Gunakan password unik yang kuat.
9. Pilih **Paket awal** yang aktif.
10. Periksa ulang subdomain, email, paket, dan password dengan teliti, lalu
    pilih **Daftarkan tenant** satu kali. Tunggu pesan hasil sebelum mencoba
    lagi agar tidak membuat permintaan berulang.

### 5.3 Apa yang terjadi setelah submit

Server akan memvalidasi data, membuat metadata tenant dan domain utamanya,
membuat database tenant, menjalankan migration dan seeder dasar, membuat akun
admin sekolah, lalu mengaktifkan subscription trial selama **14 hari**.
Tenant yang berhasil dibuat berstatus `trial`.

Portal menampilkan domain, username/email admin, dan pesan sukses. Password
awal yang dimasukkan operator tidak dapat dibaca kembali dari sistem dan tidak
dikirim ulang oleh API. Operator harus menyampaikannya kepada admin sekolah
melalui kanal aman. Hindari mengirim password melalui grup umum, tiket publik,
atau chat yang dapat diakses banyak pihak.

Provisioning juga mencatat status sementara `provisioning`. Bila proses berhasil,
status berubah ke `trial`; bila gagal, status menjadi `failed` dan alasan teknis
dicatat pada log server. Kegagalan perlu ditangani sebelum tenant digunakan.

Pendaftaran tenant **tidak**:

- membuat record DNS untuk provider domain;
- mengeluarkan atau memperpanjang sertifikat HTTPS;
- memindahkan/import data sekolah lama;
- mengisi seluruh data master akademik sekolah; atau
- membuktikan bahwa seluruh fitur telah diuji oleh sekolah.

## 6. Mengelola Tenant dan Billing

### 6.1 Mencari dan memeriksa tenant

Pada tabel tenant, periksa nama sekolah, kode, login admin yang tersimpan sebagai
metadata, domain utama, paket, tanggal billing, billing status, dan tenant
status. Gunakan pencarian/filter untuk menemukan tenant; **Refresh** memuat
ulang daftar.

### 6.2 Perbedaan status tenant dan billing

**Status tenant** adalah status layanan yang dikelola pada kolom tenant.
**Billing** adalah status subscription yang dihitung dari keberadaan
subscription aktif, tanggal mulai/akhir, akhir grace period, dan status tenant.
Status akses akhir tidak boleh diputuskan hanya dari label pada satu kolom.

| Status | Makna operasional |
|---|---|
| `trial` | Periode percobaan. Provisioning standar memberi masa 14 hari. |
| `active` | Status operasional aktif, selama subscription juga valid. |
| `grace_period` | Masa toleransi billing. Respons API memberi peringatan; selesaikan renewal sebelum masa toleransi habis. |
| `suspended` | Layanan ditangguhkan. Login ditolak dan API tenant diblokir. |
| `expired` | Subscription berakhir. Akses baca umumnya tetap tersedia, tetapi perubahan data serta memulai CBT/ujian baru diblokir. |
| `terminated` | Layanan dihentikan. Login dan API tenant ditolak. Gunakan hanya setelah keputusan penghentian disetujui. |
| `provisioning` | Proses teknis pembuatan tenant sedang berjalan. Tidak dapat dipilih/diubah secara normal dari form status. |
| `failed` | Provisioning gagal. Periksa log server; gunakan **Coba lagi** hanya setelah memastikan penyebab dan dampak pengulangan. |

Status `provisioning` dan `failed` ditampilkan sebagai status proses, bukan pilihan
operasional biasa pada dropdown. Untuk `failed`, portal menyediakan **Coba
lagi** bila ada metadata admin awal.

### 6.3 Mengubah status tenant

1. Temukan tenant yang benar dan cocokkan domainnya.
2. Ubah dropdown **Status tenant**.
3. Tinjau konfirmasi/peringatan yang ditampilkan portal.
4. Pastikan status yang dipilih sesuai keadaan kontrak dan keputusan layanan.
5. Periksa status billing dan tanggal yang terkait sesudah perubahan.

Perubahan status dapat langsung mengubah akses sekolah. `suspended` dan
`terminated` bukan cara untuk menandai tagihan terlambat tanpa koordinasi;
gunakan kebijakan billing yang berlaku dan komunikasi kepada sekolah.

### 6.4 Memperbarui paket dan masa langganan

1. Pastikan tenant benar melalui domain/subdomain.
2. Pilih paket.
3. Isi tanggal **Berakhir** sesuai periode berlangganan yang disetujui.
4. Isi **Akhir grace period** jika kebijakan kontrak menyediakan masa toleransi.
5. Pilih **Simpan** pada baris tenant.
6. Muat ulang dan verifikasi paket, tanggal, Billing, dan status tenant.

Pilih tanggal dengan cermat. Status tenant `active` saja tidak menjamin akses
aktif bila subscription tidak aktif, belum mulai, atau sudah kedaluwarsa. Jika
billing sudah lewat, tanggal grace period juga menentukan apakah akses berada
di masa toleransi atau telah kedaluwarsa.

### 6.5 Reset password admin tenant

1. Cocokkan tenant dan email/username admin pada barisnya.
2. Pilih **Reset password admin**.
3. Tetapkan password baru minimal 12 karakter, lalu isi konfirmasi.
4. Pastikan password baru cocok dengan konfirmasi, kemudian kirim.
5. Sampaikan password kepada admin sekolah melalui kanal aman.

Reset langsung mengganti password admin tenant. Password baru tidak dapat
ditampilkan atau dibaca kembali oleh superadmin setelah permintaan berhasil.
Lakukan reset hanya setelah verifikasi permintaan dan identitas pemohon.

### 6.6 Mengulang provisioning tenant gagal

Gunakan **Coba lagi** hanya untuk tenant dengan status `failed`. Tindakan ini
mengulangi proses provisioning dan dapat membuat ulang database tenant. Sebelum
memilihnya:

1. periksa log backend untuk menemukan penyebab kegagalan;
2. pastikan konfigurasi database, hak `CREATEDB`, koneksi, migration, dan
   ketersediaan storage telah sehat;
3. pastikan tenant tidak berisi data yang perlu dipertahankan, atau siapkan
   backup/restore yang sesuai; dan
4. pastikan domain dan tenant ID yang akan diproses benar.

Jangan gunakan retry sebagai tombol coba-coba. Bila data penting mungkin sudah
ada, hentikan dan eskalasikan ke operator database sebelum mengulang.

## 7. Langkah Detail Tenant sampai Go-Live

Go-live terdiri dari **kesiapan platform**, **provisioning tenant**,
**persiapan sekolah**, dan **uji penerimaan**. Ikuti urutan berikut.

### Tahap A — Siapkan platform production

1. **Setujui spesifikasi layanan.** Tetapkan root domain, paket, kuota, harga,
   masa trial/kontrak, kontak admin, dan rencana cutover.
2. **Siapkan server.** Ikuti persyaratan perangkat keras dan OS pada
   [README_GO_LIVE.md](../README_GO_LIVE.md). Instal production secara terpisah
   dari staging.
3. **Amankan konfigurasi.** Buat `.env.production` khusus production dengan
   `APP_DEBUG=false`, `APP_ENV=production`, APP_KEY serta password database dan
   Redis yang kuat. Lindungi file environment dan backup; jangan masukkan secret
   ke repository, tiket, atau chat.
4. **Siapkan DNS.** Arahkan root domain dan wildcard `*.<root-domain>` ke IP
   server. Arahkan host `admin.<root-domain>` ke aplikasi yang sama bila
   digunakan untuk portal superadmin. Pastikan tidak ada record A/AAAA lama yang
   mengarah ke server yang salah.
5. **Siapkan HTTPS.** Pasang sertifikat yang mencakup root domain, host admin,
   dan wildcard tenant. Uji renewal Certbot (`certbot renew --dry-run`) dan
   pastikan Nginx valid (`nginx -t`) sebelum menerima pengguna.
6. **Jalankan stack production.** Validasi Docker Compose, build image, jalankan
   migration dan seeder pusat, hidupkan layanan, lalu cek PostgreSQL, Redis,
   backend, frontend, Nginx, dan endpoint `/api/v1/health`.
7. **Buat superadmin pusat.** Jalankan `./scripts/create-admin.sh`; gunakan
   password unik, kuat, dan tersimpan di password manager organisasi.
8. **Siapkan backup dan monitoring.** Pastikan backup mencakup database pusat,
   semua database tenant, `storage/app`, dan konfigurasi yang diperlukan.
   Simpan salinan di media/server terpisah dan lakukan uji restore pada staging.

Rincian command instalasi VPS, konfigurasi staging terisolasi, TLS, backup,
dan restore tersedia di [README_GO_LIVE.md](../README_GO_LIVE.md) dan
[DEPLOYMENT_CHECKLIST.md](../DEPLOYMENT_CHECKLIST.md).

> Jangan menjalankan installer production untuk menyiapkan staging pada VPS
> bersama. Gunakan Compose project dan environment staging yang terpisah.
> Jangan menjalankan `docker compose down -v` pada production.

### Tahap B — Siapkan tenant dan kontrak

1. Pastikan tenant memang akan memakai subdomain pada root domain platform.
2. Tentukan subdomain unik dan nama/domain yang akan diumumkan kepada sekolah.
3. Tentukan paket dan batas siswa/storage/CBT sesuai kebutuhan.
4. Tentukan apakah tenant mulai dengan trial atau langsung masuk kontrak aktif.
5. Tetapkan tanggal akhir subscription dan, bila disetujui, akhir grace period.
6. Tetapkan admin sekolah yang berwenang menerima akses awal.
7. Bila sekolah memerlukan migrasi dari sistem lama, rencanakan impor serta
   validasi data secara terpisah. Lakukan dry-run dan backup sebelum impor.

### Tahap C — Daftarkan tenant di portal

1. Login ke portal superadmin production.
2. Buka **Sekolah & subdomain**.
3. Isi form sebagaimana dijelaskan di bagian 5.
4. Periksa alamat lengkap dan pilih paket aktif yang telah disepakati.
5. Daftarkan satu kali dan tunggu hasil provisioning.
6. Pastikan pesan sukses menampilkan domain yang benar dan tenant terlihat
   pada daftar dengan status `trial`.
7. Bila status `failed`, **jangan** memberikan akses login ke sekolah. Ikuti
   prosedur pada bagian 6.6.

Jika wildcard DNS serta sertifikat wildcard sudah berfungsi, subdomain baru
di bawah root domain biasanya tidak memerlukan record DNS atau sertifikat
terpisah. Tetap uji resolusi domain tenant aktual dari jaringan publik.

### Tahap D — Verifikasi domain dan aplikasi tenant

1. Dari jaringan di luar VPS, verifikasi subdomain mengarah ke alamat server
   yang benar menggunakan alat DNS organisasi.
2. Buka `https://<subdomain>.<root-domain>/login`. Pastikan sertifikat valid,
   tidak ada peringatan browser, dan HTTP dialihkan ke HTTPS.
3. Periksa `https://<subdomain>.<root-domain>/api/v1/health`; pastikan respons
   sehat dan tidak ada error 5xx.
4. Pastikan frontend menampilkan halaman login tenant yang benar.
5. Pastikan database dan storage yang digunakan tenant adalah milik tenant itu,
   bukan tenant lain.
6. Jangan menonaktifkan verifikasi TLS atau membagikan endpoint HTTP sebagai
   solusi sementara untuk error sertifikat.

### Tahap E — Serahkan akses dan siapkan data sekolah

1. Sampaikan URL tenant, username/email admin, password awal, dan panduan login
   kepada kontak admin yang telah diverifikasi melalui kanal aman.
2. Ingatkan admin bahwa password awal dipilih saat pendaftaran dan tidak dapat
   dilihat kembali oleh superadmin. Bila bocor atau hilang, lakukan reset
   terverifikasi melalui portal.
3. Admin sekolah login dan mengisi/memeriksa profil sekolah serta data master
   akademik: tahun ajaran, semester, jurusan/program, guru, siswa, kelas,
   enrollment, mata pelajaran, dan penugasan guru.
4. Pastikan jumlah siswa dan guru sesuai kapasitas paket dan data yang telah
   disepakati.
5. Jika mengimpor data lama, cocokkan hasil dry-run terlebih dahulu. Ambil
   backup tenant sebelum impor yang mengganti data operasional.
6. Guru membuat kelas digital, materi, tugas, kuis, absensi, kalender/deadline,
   dan pengaturan penilaian sesuai proses sekolah.
7. Bila dibutuhkan, lakukan sesi orientasi admin, guru, dan operator sekolah
   menggunakan tenant uji; jangan memakai data pribadi nyata pada demo.

Portal Superadmin hanya melakukan provisioning tenant dan manajemen billing;
pengisian konten akademik sehari-hari dilakukan melalui portal admin/guru
tenant, atau melalui prosedur impor/seed yang memang disetujui.

### Tahap F — Uji penerimaan sebelum diumumkan live

Minta perwakilan sekolah dan operator platform memeriksa:

- login admin sekolah, guru, dan siswa;
- isolasi tenant: akun satu sekolah tidak dapat membaca data sekolah lain;
- master akademik, kelas, enrollment, dan penugasan guru;
- kelas digital dan akses materi;
- pembuatan, publikasi, dan pengumpulan tugas;
- pembuatan/pengerjaan kuis dan tampilan hasil;
- sesi absensi serta pencatatan/rekap kehadiran;
- kalender dan tenggat yang diharapkan;
- pengaturan gradebook, nilai, publikasi, dan tampilan siswa;
- email/notifikasi jika digunakan;
- upload/unduh berkas sesuai kuota storage;
- akses HTTPS di desktop dan ponsel; serta
- kebutuhan perangkat sekolah seperti kamera/GPS bila fitur itu digunakan.

Catat hasil, penanggung jawab, kekurangan, serta persetujuan go-live. Jangan
gunakan file dummy sebagai pengganti data produksi yang telah diverifikasi.
Hapus atau tandai data latihan setelah UAT sesuai kebijakan sekolah.

### Tahap G — Aktifkan layanan berbayar dan umumkan go-live

1. Pastikan kontrak dan tanggal mulai/akhir layanan disetujui.
2. Pada portal, cari tenant berdasarkan domain yang benar.
3. Atur paket dan tanggal akhir subscription melalui kolom billing, lalu pilih
   **Simpan**.
4. Ubah **Status tenant** ke `active` bila aktivasi telah disetujui.
5. Periksa ulang **Billing** dan **Status tenant** setelah refresh. Status
   `active` tidak mengalahkan tanggal subscription yang sudah berakhir atau
   belum mulai.
6. Konfirmasikan kembali admin dapat login dan melakukan alur yang dibutuhkan.
7. Beritahu sekolah bahwa layanan resmi siap digunakan, sertakan URL, jalur
   bantuan, jadwal backup/maintenance, dan kebijakan pelaporan insiden.

Hindari menjadikan tenant `active` sebelum DNS/HTTPS, login, data inti, dan uji
penerimaan selesai. Untuk tenant trial, tetap pantau akhir masa trial dan
sepakati langkah konversi sebelum tanggal berakhir.

## 8. Pemeriksaan Setelah Go-Live

### Hari pertama

- pantau healthcheck, log backend/frontend, ruang disk, database, dan Redis;
- pastikan admin sekolah berhasil masuk dan proses kritis berjalan;
- cek upload file dan kapasitas storage;
- pastikan keluhan/login dan kesalahan 4xx/5xx ditangani.

### Operasional rutin

- tinjau menu **Akan kedaluwarsa** dan billing setidaknya mingguan;
- konfirmasi pembayaran/perpanjangan dengan bukti dari sistem keuangan sebelum
  mengubah periode/langganan;
- tinjau paket dan penggunaan kuota;
- verifikasi backup dan lakukan latihan restore berkala;
- lakukan update melalui proses backup, build, migration, dan verifikasi;
- tinjau akses superadmin dan reset password setelah insiden/permintaan
  terverifikasi.

## 9. Pemecahan Masalah

| Gejala | Pemeriksaan dan tindakan |
|---|---|
| Subdomain sudah digunakan | Pilih subdomain lain; identitas tenant dan domain harus unik. |
| Tidak ada paket untuk dipilih | Buka **Paket kustom**, aktifkan paket yang disetujui, lalu kembali ke form. |
| Pesan DNS tidak ditemukan / halaman tenant salah | Periksa root domain, wildcard A/AAAA, propagasi DNS, domain utama tenant, dan Nginx. |
| Peringatan sertifikat atau HTTPS gagal | Periksa sertifikat mencakup wildcard tenant, tanggal kedaluwarsa, konfigurasi Certbot, `nginx -t`, dan reload Nginx. Jangan meminta admin menerima sertifikat tidak valid. |
| Tenant berstatus `provisioning` terlalu lama | Periksa status container, koneksi PostgreSQL, log backend, migration, dan hak `CREATEDB`. Jangan mengulang pendaftaran dengan subdomain lain sebelum memastikan tenant pertama. |
| Tenant berstatus `failed` | Periksa log dan sebab; pastikan dampak database sebelum menggunakan **Coba lagi**. Retry dapat membangun ulang database tenant. |
| Admin tidak bisa login | Cocokkan host tenant, username/email dan status tenant; periksa status akun, tenant, serta billing. Jika perlu, reset password melalui proses terverifikasi. |
| Login berhasil tetapi operasi ditolak | Periksa status subscription, tanggal mulai/akhir, akhir grace period, batas paket, role pengguna, dan log API. `expired` membatasi operasi tulis/CBT. |
| Billing terlihat tidak sesuai | Refresh portal; periksa subscription terbaru, `is_active`, plan, tanggal berakhir, tanggal grace period, dan status tenant. Eskalasikan mismatch data sebelum mengubahnya. |
| Tenant lain melihat data yang sama | Hentikan UAT dan eskalasikan sebagai insiden isolasi data; jangan lanjutkan go-live. Simpan waktu, URL, akun, dan langkah reproduksi tanpa membagikan data sensitif. |

## 10. Keamanan dan Praktik Operasional

- Gunakan password unik dan kuat untuk akun superadmin, admin sekolah, database,
  Redis, dan kredensial DNS.
- Simpan password dan token di password manager/secret manager organisasi.
- Jangan mengirim secret di command-line yang dapat masuk shell history, log,
  chat, atau screenshot.
- Jangan pernah mengirim `.env.production` atau token DNS ke repository.
- Batasi API token DNS ke zona yang diperlukan dan permission minimum.
- Akses database PostgreSQL dan Redis tidak boleh dibuka langsung ke internet.
- Gunakan HTTPS saja untuk login, terutama jika portal memerlukan kamera/GPS.
- Validasi domain sebelum mereset password, memperbarui billing, menangguhkan,
  mengakhiri, atau mengulang provisioning.
- Ambil backup sebelum perubahan data besar, impor, pemulihan, atau operasi
  tenant yang berisiko.
- Jangan menjalankan `docker compose down -v` pada production; opsi `-v`
  menghapus volume data.

## Referensi Operasional

- [README go-live dan deployment](../README_GO_LIVE.md)
- [Deployment checklist](../DEPLOYMENT_CHECKLIST.md)
- [Source tampilan Portal Superadmin](../source/frontend/src/pages/SuperAdminDashboard.tsx)
- [Validasi dan API pengelolaan tenant](../source/backend/app/Http/Controllers/Api/V1/SuperAdmin/TenantManagementController.php)
- [Proses provisioning tenant](../source/backend/app/Services/TenantProvisioningService.php)
- [Installer VPS production](../install-vps.sh)
