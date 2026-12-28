# Cadangan dan pemulihan

## Yang dicadangkan

| Isi | Cara | Jadwal usulan |
|---|---|---|
| Database, termasuk berkas terenkripsi | Riwayat pemulihan Neon dan `pg_dump` ke penyimpanan terpisah | Neon berjalan terus, `pg_dump` setiap hari |
| `FIELD_ENCRYPTION_KEY`, `TOTP_ENCRYPTION_KEY` | Pengelola kata sandi perusahaan, dua pemegang | Setiap kali dibuat |
| Kode | GitHub | Setiap perubahan |

Riwayat pemulihan proyek Neon `rti-atms` saat ini 6 jam, batas paket gratis. Target kehilangan data dan waktu pulih perlu ditetapkan pemilik proses. Usulan awal: kehilangan data paling lama 24 jam dan pulih dalam 4 jam.

## Membuat cadangan

```bash
umask 077
pg_dump "$DIRECT_URL" --format=custom --no-owner --file="rtiatms-$(date +%F).dump"
```

Versi `pg_dump` tidak boleh lebih lama dari versi server. Simpan hasilnya di tempat terenkripsi dengan akses terbatas; walau berkas dan data pajak di dalamnya terenkripsi, nama dan riwayat profesional trainer tidak.

## Memulihkan

1. Buat database kosong. Pastikan akun `rtiatms_app` sudah ada di server tujuan sebelum pemulihan, supaya hak aksesnya ikut pulih.
2. `RESTORE_URL=... scripts/restore.sh rtiatms-TANGGAL.dump`. Skrip ini juga menangani cadangan yang dibuat dengan `pg_dump` lebih baru daripada server.
3. Bila memakai `pg_restore` langsung, jangan menambahkan `--no-privileges`. Tanpa hak akses yang tersimpan, fungsi database terbuka untuk semua akun.
4. `npm run db:migrate` untuk memastikan skema mutakhir.
5. `npm run files:verify` untuk memastikan semua berkas masih dapat dibuka dengan kunci yang tersimpan.
6. Arahkan `DATABASE_URL` ke database baru, lalu periksa `/api/ready`.

Setelah pemulihan, periksa penghapusan data yang disetujui setelah waktu cadangan dan jalankan ulang, supaya data yang sudah dihapus tidak hidup kembali.

## Uji pemulihan

`scripts/restore-drill.sh` mencadangkan, memulihkan ke database kosong, lalu membandingkan jumlah baris, kebijakan RLS, pemicu, hak akses, rantai audit, dan setiap berkas terenkripsi. CI menjalankannya pada setiap pull request.

| Tanggal | Lingkungan | Hasil |
|---|---|---|
| 26 Desember 2026 | Lokal, data rekaan, 5,6 MB | Lulus dalam 7 detik |

Ulangi pada salinan database Neon sebelum rilis dan sedikitnya setiap tiga bulan.
