# Proses bisnis

## Dari pendaftar menjadi trainer aktif

```mermaid
flowchart TD
  A[Calon mengisi form registrasi] --> B[Seleksi di rtiinstitute.id]
  B -->|Diterima| C[Trainer Admin membuat undangan]
  C --> D[Trainer membuka tautan dan kode email]
  D --> E[Akun aktif, profil diisi bertahap]
  E --> F[Trainer mengirim profil]
  F --> G{Verifier memeriksa}
  G -->|Perlu perbaikan| E
  G -->|Ditolak, dengan alasan| H[Selesai, hak data tetap berlaku]
  G -->|Disetujui| I[Trainer aktif]
```

Undangan berlaku 7 hari. Setiap pengingat membuat tautan baru dan mematikan tautan lama. Pembuat undangan tidak dapat menjadi verifier karena kedua peran itu tidak boleh dirangkap.

## Dari kebutuhan klien menjadi proposal

```mermaid
flowchart TD
  A[Business Development mencatat kebutuhan] --> B[Matching: syarat wajib, skor, dan bukti]
  B --> C[Kandidat dipilih manusia]
  C --> D[Trainer menjawab ketersediaan]
  D --> E[Proposal Officer menyiapkan CV khusus proposal]
  E --> F{Trainer menjawab}
  F -->|Setuju| G[Persetujuan tercatat untuk versi, penerima, dan masa berlaku itu]
  F -->|Minta revisi| E
  F -->|Tolak| C
  G --> H{Semua persetujuan lengkap?}
  H -->|Belum| I[Proposal terkunci]
  H -->|Ya| J[Management Approver memutuskan]
  J --> K[Dokumen final dibuat dan dicatat pengirimannya]
```

Dokumen final tidak dapat dibuat bila satu persetujuan ditarik, kedaluwarsa, atau versi CV berubah. Sistem tidak pernah mengirim proposal ke klien sendiri.

## Penugasan sampai pembayaran

| Tahap | Pelaku | Syarat |
|---|---|---|
| Permintaan penugasan | Program Manager | Trainer aktif dan jadwalnya tidak bentrok |
| Jawaban | Trainer | Menerima atau menolak dengan catatan |
| Konfirmasi | Program Manager | Trainer sudah menerima |
| Selesai | Program Manager | Paling cepat pada hari terakhir pelatihan |
| Evaluasi | Program Manager mencatat, Management memverifikasi | Evaluasi peserta dihitung bila responden mencapai batas minimum |
| Tagihan | Trainer | Penugasan selesai |
| Verifikasi tagihan dan pajak | Finance Officer | Data pajak dan rekening sudah diperiksa |
| Persetujuan | Management Approver | Bukan orang yang memverifikasi |
| Pembayaran | Finance Officer | Dibayar lewat bank, lalu dicatat. Sistem tidak memindahkan uang |

## Permintaan data pribadi

Trainer mengajukan dari Pusat Privasi. DPO menerima dengan tenggat 3 x 24 jam. Penghapusan diusulkan satu orang, disetujui orang lain, dan berhenti bila ada legal hold. Catatan persetujuan, audit, dan dokumen keuangan yang wajib disimpan tetap ada.
