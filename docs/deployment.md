# Deployment ke Hostinger dan Neon

## Keadaan pada 28 Desember 2026

| Bagian | Keadaan |
|---|---|
| Situs, DNS, dan sambungan GitHub `trainer.rtiinstitute.id` | Aktif. Branch `main` dibangun dan ditayangkan otomatis |
| Form registrasi | Tayang, menampilkan "Pendaftaran segera dibuka" sampai variabelnya diisi |
| Kode RTI-ATMS | Tayang sejak 26 Desember, portal menampilkan "sedang disiapkan" |
| Environment variables | Kosong |
| Database RTI-ATMS | Proyek Neon `rti-atms`, Singapura, PostgreSQL 16, database `rtiatms`. Skema terpasang dan sidiknya sama dengan `drizzle/`. Belum ada data |
| Akun aplikasi `rtiatms_app` | Dibuat tanpa kata sandi, jadi belum dapat dipakai masuk |

Portal baru terbuka setelah environment variables terisi lengkap. Form registrasi tidak bergantung padanya.

## 1. Database Neon

Proyek produksi sudah ada. Untuk lingkungan lain, misalnya staging, buat proyek Neon tersendiri dengan PostgreSQL 16, terpisah dari `rti-cert` dan database RTI lain. Region Singapura (`aws-ap-southeast-1`) berada di luar Indonesia, jadi penilaian transfer `TRANSFER-DATABASE` harus disetujui sebelum data trainer masuk.

Jalankan sebagai pemilik database:

```sql
CREATE ROLE rtiatms_app LOGIN NOSUPERUSER NOBYPASSRLS NOCREATEDB NOCREATEROLE;
```

Jangan membuat akun ini lewat tombol "Add role", karena akun dari sana mewarisi hak yang melewati RLS.

Kata sandinya dibuat oleh pemilik proyek. Konsol Neon tidak dapat me-reset akun yang belum pernah punya kata sandi, jadi urutannya:

1. Di **SQL Editor** (proyek `rti-atms`, database `rtiatms`), jalankan `ALTER ROLE rtiatms_app WITH PASSWORD '<sementara, minimal 12 karakter campuran>';`
2. Buka **Roles**, pilih `rtiatms_app`, lalu **Reset password** supaya nilai sementara diganti kata sandi acak.
3. Buka **Connect**, pilih akun `rtiatms_app` dan database `rtiatms` dengan pooling, lalu salin alamatnya langsung ke `DATABASE_URL` di hPanel.

Dari komputer operator, dengan `DIRECT_URL` milik pemilik database:

```bash
npm ci && npm run db:migrate
```

Skrip berhenti bila akun aplikasi adalah pemilik skema atau dapat melewati RLS, dan aman dijalankan ulang. Peran, izin, taksonomi, dan templat terisi sendiri saat aplikasi pertama kali menyala. Jangan memuat data rekaan di produksi.

## 2. Environment variables di hPanel

Daftar lengkap ada di [variabel lingkungan](generated/variabel-lingkungan.md). Yang wajib untuk RTI-ATMS:

| Variabel | Isi |
|---|---|
| `APP_URL` | `https://trainer.rtiinstitute.id` |
| `DATABASE_URL` | Alamat koneksi Neon dengan pooling untuk akun `rtiatms_app` |
| `AUTH_SECRET`, `TOTP_ENCRYPTION_KEY`, `AUTH_RATE_LIMIT_SECRET`, `FIELD_ENCRYPTION_KEY`, `CRON_SECRET` | Lima nilai berbeda dari `openssl rand -hex 32` |
| `ADMIN_EMAIL`, `ADMIN_NAME` | Super Admin pertama. Hapus setelah akunnya aktif |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM` | Akun pengirim RTI Institute. Tanpa ini undangan ditahan di antrean |

`DIRECT_URL` tidak boleh diisi di hPanel. Simpan salinan `FIELD_ENCRYPTION_KEY` dan `TOTP_ENCRYPTION_KEY` di pengelola kata sandi perusahaan; tanpa keduanya cadangan database tidak dapat dibuka. Mengisi environment variables menyalakan ulang aplikasi.

## 3. Cron

Email dikerjakan sesaat setelah pemicunya. Cron menjadi cadangan untuk percobaan ulang, pengingat, dan pemindaian harian. Jalankan tiap 30 menit dari berkas di luar folder publik, dengan `APP_URL` dan `CRON_SECRET` dari berkas lingkungan berizin 600:

```bash
node /home/<akun>/rtiatms-cron/run-jobs.mjs
```

Jadwal lebih rapat membuat database Neon tidak pernah tidur dan menghabiskan jatah paket gratis.

## 4. Pemeriksaan setelah rilis

1. `/` dan `/daftar` tampil seperti sebelumnya.
2. `GET /api/ready` menjawab `ready` dan semua pemeriksaan benar. Bila tidak, jawabannya menyebut nama variabel yang salah tanpa nilainya.
3. Super Admin masuk, mendaftarkan MFA, dan menyimpan kode pemulihan.
4. Halaman Pengaturan menampilkan syarat rilis yang belum terpenuhi. Undangan pertama baru dapat dikirim setelah pemberitahuan privasi terbit, kontak DPO terisi, dan dua penilaian transfer disetujui.
5. Satu undangan uji dikirim ke alamat milik staf, bukan trainer.
6. Situs RTI lain tetap menjawab. Tujuh situs Node.js berbagi batas proses akun Hostinger yang sama.

## 5. Cara mundur

| Keadaan | Tindakan | Dampak |
|---|---|---|
| Portal bermasalah, form registrasi baik | Kosongkan `DATABASE_URL` di hPanel | Portal kembali "sedang disiapkan". Data tidak berubah |
| Rilis baru bermasalah | Revert merge di GitHub, `main` dibangun ulang | Kode kembali ke versi sebelumnya. Skema tidak mundur |
| Migrasi bermasalah | Pulihkan database ke titik sebelum migrasi, lalu revert kode | Data setelah titik itu hilang. Perlu persetujuan pemilik proses |
| Claude bermasalah | Matikan `ai.enabled` di Pengaturan | Pekerjaan lain tetap berjalan secara manual |
| Integrasi bermasalah | Matikan sakelarnya di halaman Integrasi | Sistem lain tidak terpengaruh |

Setiap migrasi hanya menambah, supaya versi kode sebelumnya tetap dapat berjalan. Ambil cadangan tepat sebelum setiap migrasi produksi.
