# Panduan administrator

## Persiapan sebelum undangan pertama

Halaman **Pengaturan dan kesiapan** menghitung syaratnya dari keadaan nyata, jadi tidak ada yang bisa dicentang manual. Undangan tertahan sampai empat hal ini beres:

| Syarat | Dikerjakan oleh | Di halaman |
|---|---|---|
| Kontak petugas pelindungan data terisi | Super Admin | Pengaturan dan kesiapan |
| Pemberitahuan privasi diterbitkan | DPO, setelah ditinjau Legal | Pemberitahuan privasi |
| Penilaian transfer hosting dan database disetujui | DPO menyusun, Management menyetujui | Register privasi |

Tambahkan staf di **Pengguna dan peran**. Sistem menolak rangkap peran yang membuat seseorang memeriksa pekerjaannya sendiri. Minimal isi lima peran: Trainer Admin, Verifier, Management Approver, Finance Officer, dan DPO.

## Trainer Management Admin

1. **Undangan > Buat undangan.** Isi nama, email, dan bidang. Untuk banyak orang, tempel dari spreadsheet atau unggah CSV. Sistem memberi tahu bila email sudah pernah diundang atau namanya mirip.
2. Pantau status di halaman yang sama. Undangan yang kedaluwarsa dapat dikirim ulang; tautan lamanya mati.
3. Buka trainer di **Direktori trainer** untuk menyusun CV, kontrak, dan NDA.

Pendaftar dari form registrasi diseleksi di rtiinstitute.id. Setelah diterima, buat undangannya di sini memakai email yang sama.

## Trainer Verifier

Buka trainer berstatus menunggu verifikasi. Cocokkan setiap sertifikat, pendidikan, dan pengalaman dengan dokumennya, tetapkan tingkat kompetensi, lalu setujui, minta perbaikan, atau tolak dengan alasan. Data yang diubah trainer setelah diverifikasi otomatis kembali ke belum diverifikasi.

## Business Development dan Proposal Officer

1. Catat kebutuhan di **Kebutuhan klien**, lengkap dengan kompetensi wajib dan jadwalnya.
2. Jalankan matching. Semua trainer aktif dinilai, dan 30 teratas ditampilkan beserta alasan dan buktinya. Skor membantu memilih; keputusan tetap di tangan Anda.
3. Buat proposal dari kandidat terpilih, lalu minta ketersediaan.
4. Siapkan CV khusus proposal dan minta persetujuannya. Trainer melihat nama penerima, tujuan, versi CV, dan masa berlakunya.
5. Halaman proposal menjelaskan apa yang masih menahan. Setelah lengkap, ajukan ke Management Approver, buat dokumen final, kirim lewat kanal resmi Anda sendiri, lalu catat pengirimannya.

## Program Manager

Buat permintaan di **Penugasan dan kalender**, konfirmasi setelah trainer menerima, dan tandai selesai pada hari terakhir pelatihan. Jadwal ulang meminta jawaban baru dari trainer. Catat evaluasi setelah pelatihan; Management memverifikasinya sebelum dihitung.

## Finance Officer dan Management Approver

Finance memeriksa data pajak dan rekening, lalu memverifikasi tagihan. Management menyetujui. Setelah transfer dilakukan lewat bank, Finance mencatat tanggal dan nomor referensinya. Setiap pembukaan data rekening tercatat di jejak audit.

## Data Protection Officer

**Kasus privasi** menampilkan permintaan beserta tenggatnya. Unduh salinan data, catat tindakan, dan tutup dengan hasilnya. Penghapusan memerlukan orang kedua. Pasang legal hold bila ada sengketa. Insiden ditangani sesuai [respons insiden](respons-insiden.md).

## Super Admin

| Tugas | Tempat |
|---|---|
| Menambah, menonaktifkan, dan mengubah peran staf | Pengguna dan peran |
| Email gagal atau tertahan, templat, dan teks WhatsApp | Notifikasi |
| Menyalakan atau mematikan sambungan sistem RTI lain | Integrasi |
| Bobot matching, masa berlaku, dan batas biaya Claude | Pengaturan dan kesiapan |
| Memeriksa keutuhan jejak audit | Jejak audit |

Super Admin sengaja tidak dapat menyetujui proposal, tagihan, atau membuka rekening trainer.

## Menyalakan Claude

Empat syarat: penilaian transfer Anthropic disetujui, DPIA disetujui, kunci API terpasang di server, dan sakelar `ai.enabled` menyala. Data trainer tetap tidak diproses sampai trainer itu memberi persetujuan. Hasilnya selalu berupa usulan yang harus diterima atau ditolak staf, dan usulan dengan klaim tanpa sumber tidak dapat diterima.
