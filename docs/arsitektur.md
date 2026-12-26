# Arsitektur

## Gambaran

```mermaid
flowchart LR
  calon[Calon trainer] --> form["Form registrasi<br>/ dan /daftar"]
  form -->|token antarserver| situs[(rtiinstitute.id)]
  situs -.->|diterima, lalu diundang| admin
  trainer[Trainer] --> portal["Portal trainer<br>/portal"]
  admin[Staf RTI] --> konsol["Konsol staf<br>/app"]
  subgraph app[Satu aplikasi Next.js di Hostinger]
    form
    portal
    konsol
    api["API bertanda tangan<br>/api/v1"]
    antrean[Antrean pekerjaan]
  end
  portal --> db[("Neon PostgreSQL<br>RLS, berkas terenkripsi")]
  konsol --> db
  api --> db
  antrean --> db
  antrean --> smtp[SMTP RTI Institute]
  konsol -.->|"mati secara bawaan"| claude[Claude API]
  api -.->|"mati secara bawaan"| mitra[cert, trainlive, cams, rticore]
```

## Pilihan utama

| Bagian | Pilihan | Alasan |
|---|---|---|
| Aplikasi | Next.js 16, React 19, TypeScript | Sama dengan rtiinstitute.id dan cert, jadi perawatannya satu pola |
| Database | PostgreSQL 16 di Neon, Drizzle ORM | Proyek terpisah dari sistem RTI lain. Tidak ada akses langsung antardatabase |
| Berkas | Terenkripsi AES-256-GCM di PostgreSQL | Hostinger Business tidak punya penyimpanan objek privat. Tidak ada berkas di folder publik |
| Pekerjaan latar | Tabel antrean di PostgreSQL, dibantu cron | Tidak memerlukan layanan tambahan, dan pekerjaan tidak hilang saat proses mati |
| PDF dan DOCX | Dibuat di server dengan pdfkit dan penyusun DOCX sendiri | Tidak memerlukan browser atau proses luar di hosting |

## Batas antara form registrasi dan RTI-ATMS

Keduanya berada di grup rute dengan layout, gaya, dan header keamanan masing-masing: `src/app/(registrasi)` dan `src/app/(atms)`. `src/proxy.ts` hanya menangani alamat RTI-ATMS. Gangguan database atau konfigurasi RTI-ATMS tidak menghentikan form registrasi.

## Lapisan penjagaan data

1. **Sesi.** Setiap permintaan memuat pengguna, peran, dan izinnya dari database. Peran yang dicabut langsung berlaku.
2. **Izin.** Setiap tindakan server menyebut satu izin. Tindakan trainer hanya memakai ID trainer dari sesinya sendiri.
3. **Row Level Security.** Identitas dan izin diteruskan ke PostgreSQL per transaksi. Aplikasi memakai akun yang bukan pemilik tabel, sehingga kueri yang lupa disaring tetap tidak dapat membaca data orang lain.
4. **Pemicu.** Perubahan status, pemisahan tugas, penguncian CV, dan syarat proposal diperiksa lagi di database.
5. **Enkripsi.** Berkas, data pajak, rekening, dan isi pesan dienkripsi sebelum disimpan. Kuncinya hanya ada di environment variables.
6. **Audit.** Jejak audit dirantai dengan hash. Akun aplikasi tidak dapat mengubah atau menghapusnya.

## Alur Claude

Sakelar dan persetujuan tata kelola, persetujuan trainer, batas biaya, daftar kolom yang boleh dikirim, nama samaran, redaksi, pemanggilan dengan skema JSON, pemeriksaan klaim tanpa sumber, lalu tinjauan manusia. Satu langkah gagal berarti hasil tidak dipakai. Nama trainer tidak pernah dikirim; penandanya diganti kembali setelah jawaban diterima.

## Peta kode

| Folder | Isi |
|---|---|
| `src/app/(registrasi)`, `src/lib/{intake,registration*,academies,draft-storage}.ts` | Form registrasi publik |
| `src/app/(atms)/portal`, `src/app/(atms)/app` | Portal trainer dan konsol staf |
| `src/lib` | Aturan bisnis, satu berkas per bidang |
| `src/lib/ai` | Gateway Claude, masukan yang diizinkan, dan registri prompt |
| `drizzle` | Skema dan kontrol database. Berkas yang sudah diterapkan tidak boleh diubah |
| `scripts` | Migrasi, data awal, dokumen, contoh CV, dan uji pemulihan |
