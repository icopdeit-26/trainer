# Matriks peran dan izin

<!-- Dibuat oleh `npm run docs`. Jangan diubah langsung. -->

| Peran | Cakupan | Tugas |
|---|---|---|
| Super Admin | Staf RTI Institute | Mengelola pengguna, peran, integrasi, dan pengaturan. Tidak dapat menyetujui proposal, honorarium, atau membuka rekening trainer. |
| Trainer Management Admin | Staf RTI Institute | Mengundang trainer, mendampingi onboarding, menyusun CV, kontrak, dan materi. |
| Trainer Verifier | Staf RTI Institute | Memeriksa profil, dokumen, sertifikasi, dan tingkat kompetensi. |
| Business Development | Staf RTI Institute | Mencatat kebutuhan klien, menjalankan matching, dan memilih kandidat. |
| Proposal Officer | Staf RTI Institute | Menyusun proposal, meminta persetujuan CV, dan memfinalkan dokumen. |
| Program Manager | Staf RTI Institute | Menjadwalkan, menugaskan, dan mengevaluasi trainer. |
| Finance Officer | Staf RTI Institute | Memverifikasi data pembayaran, pajak, dan tagihan, lalu mencatat pembayaran. |
| Management Approver | Staf RTI Institute | Menyetujui proposal, tarif, dan tagihan. |
| Data Protection Officer | Staf RTI Institute | Mengawasi privasi, permintaan hak subjek data, retensi, dan insiden data pribadi. |
| Internal Auditor | Staf RTI Institute | Akses baca untuk audit. Rekening dan pajak trainer tetap tertutup. |
| Associate Trainer | Data miliknya sendiri | Mengelola profil, CV, jadwal, dan persetujuannya sendiri. |
| AI Service Account | Staf RTI Institute | Identitas gateway Claude pada jejak audit. Tidak dapat dipakai masuk dan tidak memiliki akses database langsung. |

## Izin per peran

| Izin | Super Admin | Trainer Management Admin | Trainer Verifier | Business Development | Proposal Officer | Program Manager | Finance Officer | Management Approver | Data Protection Officer | Internal Auditor |
|---|---|---|---|---|---|---|---|---|---|---|
| Melihat undangan | ✓ | ✓ | ✓ |  |  |  |  |  |  | ✓ |
| Membuat, mengirim, dan mencabut undangan |  | ✓ |  |  |  |  |  |  |  |  |
| Melihat profil profesional trainer | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Melihat email dan nomor kontak trainer |  | ✓ | ✓ |  |  | ✓ | ✓ |  | ✓ |  |
| Mengubah status hubungan trainer |  | ✓ |  |  |  |  |  |  |  |  |
| Memverifikasi profil, dokumen, dan kompetensi |  |  | ✓ |  |  |  |  |  |  |  |
| Membuka dokumen profesional trainer |  | ✓ | ✓ |  |  |  |  |  |  | ✓ |
| Mengelola taksonomi kompetensi | ✓ | ✓ |  |  |  |  |  |  |  |  |
| Melihat CV |  | ✓ | ✓ | ✓ | ✓ |  |  | ✓ |  | ✓ |
| Menyusun CV |  | ✓ |  |  | ✓ |  |  |  |  |  |
| Melihat register persetujuan dan pengungkapan data |  | ✓ |  |  | ✓ |  |  |  | ✓ | ✓ |
| Melihat kebutuhan klien dan hasil matching | ✓ | ✓ |  | ✓ | ✓ | ✓ |  | ✓ |  | ✓ |
| Mengelola kebutuhan klien |  |  |  | ✓ |  |  |  |  |  |  |
| Menjalankan matching trainer |  |  |  | ✓ |  |  |  |  |  |  |
| Melihat proposal | ✓ |  |  | ✓ | ✓ | ✓ |  | ✓ |  | ✓ |
| Menyusun proposal dan meminta persetujuan CV |  |  |  | ✓ | ✓ |  |  |  |  |  |
| Menyetujui proposal |  |  |  |  |  |  |  | ✓ |  |  |
| Memfinalkan dan mencatat pengiriman proposal |  |  |  |  | ✓ |  |  |  |  |  |
| Melihat jadwal dan penugasan | ✓ | ✓ |  | ✓ |  | ✓ | ✓ | ✓ |  | ✓ |
| Mengelola jadwal dan penugasan |  | ✓ |  |  |  | ✓ |  |  |  |  |
| Melihat evaluasi trainer |  | ✓ | ✓ |  |  | ✓ |  | ✓ |  | ✓ |
| Mencatat evaluasi trainer |  |  |  |  |  | ✓ |  |  |  |  |
| Memverifikasi dan mengoreksi evaluasi |  |  |  |  |  |  |  | ✓ |  |  |
| Mengelola rencana pengembangan |  | ✓ |  |  |  | ✓ |  |  |  |  |
| Melihat kontrak dan NDA |  | ✓ |  |  |  | ✓ | ✓ | ✓ |  | ✓ |
| Mengelola kontrak dan NDA |  | ✓ |  |  |  |  |  |  |  |  |
| Melihat identitas legal, pajak, dan rekening |  |  |  |  |  |  | ✓ |  |  |  |
| Memverifikasi data administratif |  |  |  |  |  |  | ✓ |  |  |  |
| Melihat honorarium |  |  |  |  |  |  | ✓ | ✓ |  | ✓ |
| Mengusulkan tarif honorarium |  |  |  |  |  |  | ✓ |  |  |  |
| Menyetujui tarif honorarium |  |  |  |  |  |  |  | ✓ |  |  |
| Melihat tagihan dan pembayaran |  |  |  |  |  |  | ✓ | ✓ |  | ✓ |
| Memverifikasi tagihan dan pajak |  |  |  |  |  |  | ✓ |  |  |  |
| Menyetujui tagihan |  |  |  |  |  |  |  | ✓ |  |  |
| Mencatat pembayaran |  |  |  |  |  |  | ✓ |  |  |  |
| Melihat repositori materi |  | ✓ |  |  |  | ✓ |  |  |  | ✓ |
| Mengelola materi dan hak kekayaan intelektual |  | ✓ |  |  |  |  |  |  |  |  |
| Memakai asisten Claude |  | ✓ | ✓ | ✓ | ✓ | ✓ |  |  |  |  |
| Mengelola prompt, anggaran, dan kill switch AI | ✓ |  |  |  |  |  |  |  |  |  |
| Melihat register privasi | ✓ |  |  |  |  |  |  | ✓ | ✓ | ✓ |
| Menangani permintaan hak subjek data dan register privasi |  |  |  |  |  |  |  |  | ✓ |  |
| Menyetujui penilaian privasi dan penghapusan data |  |  |  |  |  |  |  | ✓ |  |  |
| Melihat insiden | ✓ |  |  |  |  |  |  |  | ✓ | ✓ |
| Menangani insiden | ✓ |  |  |  |  |  |  |  | ✓ |  |
| Melihat log notifikasi | ✓ | ✓ |  |  |  |  |  |  | ✓ | ✓ |
| Mengelola template dan kiriman manual | ✓ | ✓ |  |  |  |  |  |  |  |  |
| Melihat dasbor dan laporan | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Mengelola integrasi | ✓ |  |  |  |  |  |  |  |  |  |
| Mengelola pengguna dan peran | ✓ |  |  |  |  |  |  |  |  |  |
| Mengubah pengaturan sistem | ✓ |  |  |  |  |  |  |  |  |  |
| Melihat jejak audit | ✓ |  |  |  |  |  |  |  | ✓ | ✓ |

## Peran yang tidak boleh dirangkap

| Peran | Tidak boleh dirangkap dengan |
|---|---|
| Management Approver | Business Development |
| Management Approver | Proposal Officer |
| Management Approver | Finance Officer |
| Management Approver | Super Admin |
| Management Approver | Data Protection Officer |
| Finance Officer | Super Admin |
| Finance Officer | Trainer Management Admin |
| Trainer Verifier | Trainer Management Admin |
| Data Protection Officer | Super Admin |
| Internal Auditor | Super Admin |
| Internal Auditor | Trainer Management Admin |
| Internal Auditor | Trainer Verifier |
| Internal Auditor | Business Development |
| Internal Auditor | Proposal Officer |
| Internal Auditor | Program Manager |
| Internal Auditor | Finance Officer |
| Internal Auditor | Management Approver |

Pemisahan tugas juga dijaga pemicu database. Pengaju tidak dapat menyetujui proposal, tarif, tagihan, penghapusan data, atau perubahan prompt miliknya sendiri, walau perannya mengizinkan.
