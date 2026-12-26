# Trainer RTI Institute

Kode situs https://trainer.rtiinstitute.id: halaman utama dan form registrasi associate trainer.

## Cara kerjanya

Situs ini tidak menyimpan data trainer. Isian diteruskan satu kali ke pendaftaran trainer di rtiinstitute.id, yang memegang data, seleksi di `/admin/trainer`, dan pengiriman ke RTICORE. Dengan begitu hanya ada satu sumber data trainer.

1. Trainer mengisi lima langkah di `/daftar`. Isiannya tersimpan di browser miliknya selama paling lama 30 hari dan dihapus setelah terkirim. CV dan persetujuan tidak ikut disimpan.
2. `POST /api/pendaftaran` memeriksa asal, jumlah percobaan, isi, dan CV, lalu meneruskannya dengan token antarserver.
3. Situs utama membuat nomor pendaftaran. Mengirim ulang isi yang sama setelah koneksi putus tidak membuat pendaftaran kedua.

Kode bidang, batas panjang isian, dan bunyi persetujuan mengikuti repositori `rtiinstitute`. Ubah keduanya bersamaan.

## Membuka pendaftaran

Selama variabel berikut kosong, situs menampilkan "Pendaftaran segera dibuka" dan tidak menerima isian.

| Variabel | Isi |
| --- | --- |
| `RTI_TRAINER_INTAKE_URL` | `https://rtiinstitute.id/api/requests/trainer` |
| `RTI_TRAINER_INTAKE_TOKEN` | Token acak minimal 32 karakter, sama di kedua situs |

Situs utama harus lebih dulu menerima token ini dan sudah memiliki tabel trainer. Halaman utama mulai boleh diindeks mesin pencari setelah pendaftaran terbuka.

## Menjalankan di komputer lokal

Butuh Node.js 24.

```bash
npm install
npm run dev
npm test
```

Salin `.env.example` menjadi `.env.local` bila ingin menyambungkannya ke salinan lokal situs utama.

## Deploy

Hostinger membangun dan menayangkan branch `main` setiap ada push atau merge. Kerjakan perubahan di branch lain dan gabungkan lewat pull request.

Repositori ini publik. Simpan token di environment variables Hostinger, bukan di kode.
