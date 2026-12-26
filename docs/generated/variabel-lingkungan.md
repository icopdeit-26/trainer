# Inventaris variabel lingkungan

<!-- Dibuat oleh `npm run docs`. Jangan diubah langsung. -->

Nilai tidak pernah disimpan di repositori. Produksi diisi lewat hPanel, dan setiap lingkungan memakai rahasia yang berbeda.

| Variabel | Bagian | Rahasia | Keterangan |
|---|---|---|---|
| `RTI_TRAINER_INTAKE_URL` | Form registrasi publik | Tidak | Sambungan ke pendaftaran trainer di rtiinstitute.id. Selama salah satunya kosong, situs menampilkan "Pendaftaran segera dibuka". |
| `RTI_TRAINER_INTAKE_TOKEN` | Form registrasi publik | Ya | Token acak minimal 32 karakter, sama dengan RTI_TRAINER_INTAKE_TOKEN di situs utama. |
| `RTI_ALLOW_LOCAL_INTAKE` | Form registrasi publik | Tidak | Hanya untuk komputer lokal: izinkan alamat http://localhost. |
| `APP_URL` | RTI-ATMS | Tidak |  |
| `DATABASE_URL` | RTI-ATMS | Ya | Akun aplikasi: bukan pemilik tabel, tanpa SUPERUSER dan BYPASSRLS. Koneksi jarak jauh selalu memakai sslmode=verify-full. |
| `DB_POOL_MAX` | RTI-ATMS | Tidak |  |
| `DIRECT_URL` | RTI-ATMS | Ya | Akun pemilik skema, hanya untuk migrasi dari komputer operator. Jangan diisi di hPanel. |
| `APP_DB_ROLE` | RTI-ATMS | Tidak |  |
| `AUTH_SECRET` | RTI-ATMS | Ya | Masing-masing 32 byte heksadesimal dan berbeda: openssl rand -hex 32 |
| `TOTP_ENCRYPTION_KEY` | RTI-ATMS | Ya |  |
| `AUTH_RATE_LIMIT_SECRET` | RTI-ATMS | Ya |  |
| `FIELD_ENCRYPTION_KEY` | RTI-ATMS | Ya | Mengunci berkas, data pajak, rekening, dan isi pesan. Bila hilang, data itu tidak dapat dibuka lagi. |
| `CRON_SECRET` | RTI-ATMS | Ya |  |
| `INTEGRATION_API_SECRET` | RTI-ATMS | Ya | Kosong berarti seluruh API integrasi tertutup. |
| `ADMIN_EMAIL` | RTI-ATMS | Tidak | Undangan Super Admin pertama. Hapus setelah akun aktif. |
| `ADMIN_NAME` | RTI-ATMS | Tidak |  |
| `SMTP_HOST` | RTI-ATMS | Tidak | Tanpa SMTP_HOST dan SMTP_FROM, email ditahan di antrean dan tidak hilang. |
| `SMTP_PORT` | RTI-ATMS | Tidak |  |
| `SMTP_USER` | RTI-ATMS | Tidak |  |
| `SMTP_PASSWORD` | RTI-ATMS | Ya |  |
| `SMTP_FROM` | RTI-ATMS | Tidak |  |
| `ANTHROPIC_API_KEY` | RTI-ATMS | Ya | Claude API. Tetap mati sampai penilaian transfer dan DPIA disetujui di aplikasi. |
| `CLAMD_ADDRESS` | RTI-ATMS | Tidak | Alamat clamd di jaringan privat, misalnya 10.0.0.5:3310. Kosong berarti hanya pemeriksaan isi bawaan. |
| `TRUSTED_IP_HEADER` | RTI-ATMS | Tidak | Header yang diisi proxy tepercaya dengan IP klien. Entri terakhir yang dipakai. |

## Pengaturan di dalam aplikasi

Diubah oleh Super Admin di halaman Pengaturan dan tercatat di jejak audit.

| Kode | Arti | Nilai bawaan |
|---|---|---|
| `org.controller` | Badan hukum pengendali data pribadi | PT Riset Teknologi Indonesia (RTI Institute) |
| `org.privacy_contact` | Kontak petugas pelindungan data (email atau telepon) | (kosong) |
| `org.contact_whatsapp` | Nomor WhatsApp resmi, format 62… | 6287883336017 |
| `invitation.valid_days` | Masa berlaku undangan (hari) | 7 |
| `invitation.reminder_days` | Jarak pengingat undangan (hari) | 3 |
| `invitation.max_reminders` | Pengingat paling banyak per undangan | 2 |
| `cv.proposal_consent_days` | Masa berlaku persetujuan CV per proposal (hari) | 90 |
| `evaluation.min_sample` | Jumlah responden minimum agar evaluasi peserta dihitung | 5 |
| `match.competency` | Kesesuaian kompetensi | 30 |
| `match.industry` | Pengalaman industri | 20 |
| `match.training` | Pengalaman pelatihan relevan | 15 |
| `match.certification` | Sertifikasi | 10 |
| `match.availability` | Ketersediaan | 10 |
| `match.performance` | Evaluasi kinerja | 10 |
| `match.budget` | Kesesuaian anggaran | 5 |
| `ai.enabled` | Claude AI (on atau off). Off adalah kill switch. | off |
| `ai.monthly_budget_usd` | Batas biaya per bulan (USD) | 25 |
| `ai.daily_requests_per_user` | Permintaan per pengguna per hari | 40 |
