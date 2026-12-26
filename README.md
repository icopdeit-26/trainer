# Trainer RTI Institute

Kode situs https://trainer.rtiinstitute.id. Isinya dua bagian yang dapat berjalan sendiri-sendiri:

| Bagian | Alamat | Untuk siapa |
|---|---|---|
| Form registrasi | `/`, `/daftar` | Calon associate trainer. Terbuka untuk umum |
| RTI-ATMS | `/trainer`, `/undangan`, `/masuk`, `/portal`, `/app` | Trainer yang sudah diundang dan staf RTI Institute |

Alurnya: calon mengisi form, tim menyeleksi di `/admin/trainer` pada rtiinstitute.id, lalu calon yang diterima diundang ke RTI-ATMS untuk melengkapi profil, menyetujui CV, dan menerima penugasan.

## Form registrasi

Form ini tidak menyimpan data. Isian diteruskan satu kali ke pendaftaran trainer di rtiinstitute.id, yang memegang data dan seleksinya.

1. Trainer mengisi lima langkah di `/daftar`. Isiannya tersimpan di browser miliknya selama paling lama 30 hari dan dihapus setelah terkirim. CV dan persetujuan tidak ikut disimpan.
2. `POST /api/pendaftaran` memeriksa asal, jumlah percobaan, isi, dan CV, lalu meneruskannya dengan token antarserver.
3. Situs utama membuat nomor pendaftaran. Mengirim ulang isi yang sama setelah koneksi putus tidak membuat pendaftaran kedua.

Kode bidang, batas panjang isian, dan bunyi persetujuan mengikuti repositori `rtiinstitute`. Ubah keduanya bersamaan.

Selama variabel berikut kosong, situs menampilkan "Pendaftaran segera dibuka" dan tidak menerima isian.

| Variabel | Isi |
| --- | --- |
| `RTI_TRAINER_INTAKE_URL` | `https://rtiinstitute.id/api/requests/trainer` |
| `RTI_TRAINER_INTAKE_TOKEN` | Token acak minimal 32 karakter, sama di kedua situs |

Situs utama harus lebih dulu menerima token ini dan sudah memiliki tabel trainer. Halaman utama mulai boleh diindeks mesin pencari setelah pendaftaran terbuka.

## RTI-ATMS

Sistem pengelolaan associate trainer: undangan, profil, verifikasi, CV, persetujuan, matching, proposal, jadwal, penugasan, evaluasi, kontrak, honorarium, dan privasi. Selama variabelnya belum lengkap, alamat RTI-ATMS menampilkan "sedang disiapkan" dan form registrasi tetap berjalan.

Mulai dari [docs/README.md](docs/README.md).

## Menjalankan di komputer lokal

Butuh Node.js 24 dan PostgreSQL 16. Form registrasi saja tidak memerlukan database.

```bash
npm ci
cp .env.example .env          # isi DATABASE_URL, DIRECT_URL, dan rahasia
npm run db:migrate
npm run db:seed:synthetic     # data rekaan, ditolak di luar database lokal
npm run dev
```

Kata sandi akun rekaan dicetak setelah data terpasang.

## Pemeriksaan

```bash
npm run typecheck && npm run lint && npm test
npm run build && npm run test:e2e
npm run docs                  # memperbarui docs/generated
```

## Deploy

Hostinger membangun dan menayangkan branch `main` setiap ada push atau merge. Kerjakan perubahan di branch lain dan gabungkan lewat pull request. Langkah produksi ada di [docs/deployment.md](docs/deployment.md).

Repositori ini publik. Simpan rahasia di environment variables Hostinger, bukan di kode. Jangan menaruh data trainer, klien, atau laporan keamanan di sini.
