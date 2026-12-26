# Prosedur respons insiden

Berlaku untuk gangguan keamanan dan kegagalan pelindungan data pribadi pada RTI-ATMS dan form registrasi. Waktu tanggap di bawah adalah usulan yang perlu disahkan Management.

| Tingkat | Contoh | Tanggapan awal |
|---|---|---|
| Kritis | Data trainer terbuka, akun Super Admin diambil alih, rantai audit rusak | 1 jam |
| Tinggi | CV terkirim tanpa persetujuan, akun staf diambil alih, rahasia server terpapar | 4 jam |
| Sedang | Email tertahan, antrean gagal, unggahan ditolak berulang | 1 hari kerja |

## Tahapan

| Tahap di sistem | Yang dilakukan |
|---|---|
| Deteksi | Catat di halaman **Insiden**: waktu, pelapor, gejala, dan alamat halaman. Tunjuk satu koordinator |
| Triase | Tetapkan tingkat dan apakah data pribadi terlibat |
| Pembatasan | Nonaktifkan akun terkait. Matikan Claude atau integrasi bila terlibat. Untuk menutup portal sepenuhnya, kosongkan `DATABASE_URL` di hPanel; form registrasi tetap berjalan |
| Investigasi | Sebelum memperbaiki apa pun, buat cabang Neon dari keadaan saat itu dan ekspor jejak audit |
| Penilaian dampak | Tentukan data, jumlah orang, dan akibatnya. Saat kegagalan dipastikan, tandai di sistem supaya tenggat 3 x 24 jam mulai dihitung |
| Pemberitahuan | Lihat bagian berikut |
| Pemulihan | Perbaiki lewat branch dan pull request, jalankan seluruh pengujian, lalu rilis |
| Tinjauan akhir | Dalam lima hari kerja, tulis penyebab, dampak, dan pencegahannya |

## Pemberitahuan data pribadi

UU Nomor 27 Tahun 2022 Pasal 46 mewajibkan pemberitahuan tertulis kepada subjek data dan lembaga paling lambat 3 x 24 jam. Isinya paling sedikit: data yang terungkap, kapan dan bagaimana terungkap, serta upaya penanganan dan pemulihannya. PP Nomor 33 Tahun 2026 yang berlaku 16 Januari 2027 mengatur rinciannya; DPO dan Legal memastikan bentuk serta alamat lembaga yang dituju saat itu.

Sistem mengirim pemberitahuan ke trainer terdampak dengan templat `incident.subject` dan menolak penutupan insiden data pribadi sebelum pemberitahuan ke lembaga dicatat.

## Mengganti rahasia yang terpapar

| Rahasia | Akibat penggantian |
|---|---|
| `AUTH_SECRET` | Semua sesi berakhir dan kode pemulihan batal |
| `TOTP_ENCRYPTION_KEY` | Semua orang mendaftarkan MFA ulang |
| `FIELD_ENCRYPTION_KEY` | Berkas dan data administratif lama tidak dapat dibuka. Jangan diganti tanpa mengenkripsi ulang lebih dulu |
| `CRON_SECRET`, `INTEGRATION_API_SECRET` | Cron atau sistem mitra terputus sampai nilainya diperbarui |
| Kata sandi `rtiatms_app` | Aplikasi berhenti sampai `DATABASE_URL` diperbarui |

## Kontak

Diisi sebelum rilis: koordinator insiden, DPO, Legal, Management, pemegang akun Hostinger, dan pemegang akun Neon.
