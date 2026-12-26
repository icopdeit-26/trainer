# Bukti UAT

Dijalankan 26 Desember 2026 pada lingkungan lokal terisolasi dengan data rekaan, memakai PostgreSQL 16 dan akun runtime yang sama batasannya dengan produksi. Ini uji sistem oleh pengembang. UAT oleh pengguna RTI Institute belum dilakukan.

| Skenario mandat | Yang dibuktikan | Bukti |
|---|---|---|
| 1 sampai 3 | Undangan dikirim, trainer memverifikasi email, dan token mati setelah aktivasi | `workflow`, `flow` |
| 4 dan 5 | Trainer mengisi profil, verifikator memeriksa, dan trainer tidak dapat memverifikasi dirinya | `workflow`, `flow` |
| 6 dan 7 | Claude menyusun draf hanya setelah persetujuan, dan versi CV yang disetujui terkunci | `workflow` dengan layanan Claude tiruan |
| 8 dan 9 | Matching memberi alasan, bukti, dan syarat kelayakan | `workflow`, `flow` |
| 10 sampai 12 | Proposal tertahan sampai trainer menyetujui versi CV, lalu difinalkan orang yang berwenang | `workflow`, `flow` |
| 13 dan 14 | Penarikan persetujuan menghentikan pemakaian baru | `workflow`, `flow` |
| 15 | Penugasan diterima, jadwal bentrok ditolak, dan jadwal ulang meminta jawaban baru | `workflow`, `flow` |
| 16 | Evaluasi diverifikasi orang lain dan trainer dapat menanggapi | `workflow`, `flow` |
| 17 | Honorarium melalui verifikasi, persetujuan, dan pencatatan oleh orang berbeda | `workflow`, `flow` |
| 18 | Permintaan hak data punya tenggat; penghapusan memerlukan dua orang dan menghormati legal hold | `workflow`, `flow` |
| 19 | Semua tindakan tercatat pada rantai audit yang utuh | `workflow` |
| 20 | Cadangan dapat dipulihkan dan tetap terjaga aksesnya | `scripts/restore-drill.sh` |

`workflow` dan `security` ada di `tests/atms/`, `flow` di `tests/e2e/flow.spec.ts`. Perincian per kebutuhan ada di [matriks keterlacakan](generated/matriks-keterlacakan.md).

## Hasil

| Pemeriksaan | Hasil |
|---|---|
| Uji alur bisnis dan keamanan | 40 dari 40 lulus |
| Uji form registrasi yang sudah ada | 15 dari 15 lulus, tanpa perubahan pada ujinya |
| Uji peramban, termasuk WCAG 2.2 AA otomatis pada lebar 1366, 820, dan 375 piksel | 15 dari 15 lulus |
| Uji pemulihan | Lulus dalam 7 detik untuk 5,6 MB |
| Latihan rilis pada database kosong | Lulus: migrasi, data referensi, undangan admin lewat SMTP lokal, dan cron |
| Situs tanpa konfigurasi RTI-ATMS | Form registrasi berjalan, portal menampilkan "sedang disiapkan" |

## Kinerja

Diukur di mesin uji dua inti dengan 1.005 profil rekaan, 200 permintaan, 10 bersamaan.

| Halaman | Median | Persentil 95 |
|---|---|---|
| Beranda registrasi | 56 ms | 206 ms |
| Dasbor trainer | 164 ms | 228 ms |
| Dasbor staf | 291 ms | 352 ms |
| Direktori trainer | 178 ms | 216 ms |
| Matching seluruh trainer | 139 ms | tidak diukur |

Angka ini tidak mewakili Hostinger dan Neon, yang belum diuji.

## Yang belum diuji

- Penerimaan oleh pengguna sebenarnya dari setiap peran
- SMTP RTI Institute, Neon, dan Hostinger
- Claude sungguhan; pengujian memakai layanan tiruan
- Sambungan ke cert, TrainLive, CAMS, dan RTICORE
- Pembaca layar dan perangkat fisik
- Uji penetrasi oleh pihak independen
