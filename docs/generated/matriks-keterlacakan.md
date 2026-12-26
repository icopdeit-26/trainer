# Matriks keterlacakan kebutuhan

<!-- Dibuat oleh `npm run docs`. Jangan diubah langsung. -->

49 kebutuhan: 39 berfungsi, 9 sebagian, 1 belum. "Berfungsi" berarti berjalan pada lingkungan uji dengan data rekaan, bukan berarti sudah dipakai di produksi.

| Kode | Kebutuhan | Status | Lokasi | Bukti uji | Yang belum ada |
|---|---|---|---|---|---|
| UND-01 | Undangan pribadi dengan token sekali pakai, berlaku 7 hari, dan dapat dicabut | Berfungsi | `src/lib/invitations.ts` | tests/atms/workflow.test.ts<br>tests/atms/security.test.ts<br>tests/e2e/flow.spec.ts |  |
| UND-02 | Kode verifikasi email sebelum aktivasi akun | Berfungsi | `src/lib/invitations.ts` | tests/atms/workflow.test.ts<br>tests/e2e/flow.spec.ts |  |
| UND-03 | Undangan massal, pengingat terbatas, dan status perjalanan undangan | Sebagian | `src/lib/invitations.ts` | tests/atms/workflow.test.ts | Impor lewat CSV atau tempel dari spreadsheet, belum .xlsx langsung |
| UND-04 | Form registrasi publik tetap berjalan sebagai pintu masuk seleksi | Berfungsi | `src/app/(registrasi)` | tests/e2e/registrasi.spec.ts |  |
| ONB-01 | Form bertahap sepuluh langkah, tersimpan otomatis, dan dapat dilanjutkan | Berfungsi | `src/app/(atms)/portal/profil`, `src/lib/onboarding.ts` | tests/atms/workflow.test.ts<br>tests/e2e/flow.spec.ts<br>tests/e2e/pages.spec.ts |  |
| ONB-02 | Verifikasi dokumen, kompetensi, dan profil oleh petugas berbeda | Berfungsi | `src/lib/onboarding.ts`, `drizzle/0001_security.sql` | tests/atms/workflow.test.ts<br>tests/e2e/flow.spec.ts |  |
| ONB-03 | Pengalaman yang terikat NDA memakai nama samaran di CV; nama aslinya hanya untuk petugas verifikasi | Berfungsi | `src/lib/records.ts` | tests/atms/workflow.test.ts<br>tests/e2e/flow.spec.ts |  |
| ONB-04 | Data identitas, pajak, dan rekening baru diminta setelah ada kontrak atau penugasan | Berfungsi | `src/lib/finance.ts` | tests/atms/workflow.test.ts<br>tests/atms/security.test.ts |  |
| CV-01 | Enam templat ditambah versi dwibahasa, PDF dan DOCX | Berfungsi | `src/lib/cv-pdf.ts`, `src/lib/docx.ts` | tests/atms/workflow.test.ts<br>tests/e2e/flow.spec.ts<br>tests/e2e/pages.spec.ts |  |
| CV-02 | Versi terkunci setelah disetujui, dengan sidik isi | Berfungsi | `src/lib/cv.ts`, `drizzle/0001_security.sql` | tests/atms/workflow.test.ts<br>tests/atms/security.test.ts |  |
| CV-03 | Trainer memeriksa, mengunci bagian, menyetujui, atau meminta revisi | Berfungsi | `src/app/(atms)/portal/cv` | tests/atms/workflow.test.ts<br>tests/e2e/flow.spec.ts |  |
| CV-04 | Ekstraksi CV lama | Sebagian | `src/lib/ai/inputs.ts` | tests/atms/security.test.ts | Hanya DOCX. PDF dan hasil pindai belum dibaca |
| PST-01 | Sepuluh persetujuan terpisah, berversi, dan dapat ditarik | Berfungsi | `src/lib/consent.ts` | tests/atms/workflow.test.ts<br>tests/e2e/flow.spec.ts |  |
| PST-02 | Persetujuan CV per proposal dengan penerima, tujuan, versi, dan masa berlaku | Berfungsi | `src/lib/proposals.ts` | tests/atms/workflow.test.ts<br>tests/e2e/flow.spec.ts |  |
| PST-03 | Penarikan langsung menghentikan pemakaian baru | Berfungsi | `drizzle/0001_security.sql` | tests/atms/workflow.test.ts<br>tests/e2e/flow.spec.ts |  |
| MTC-01 | Skor berbobot 30/20/15/10/10/10/5 dengan syarat wajib dan bukti | Berfungsi | `src/lib/matching.ts` | tests/atms/workflow.test.ts<br>tests/e2e/flow.spec.ts |  |
| MTC-02 | Penjelasan hasil matching oleh Claude | Sebagian | `src/lib/ai/gateway.ts` | tests/atms/security.test.ts | Diuji dengan layanan tiruan. Claude belum pernah dipanggil sungguhan |
| PRP-01 | Proposal tertahan sampai semua persetujuan CV lengkap | Berfungsi | `src/lib/proposals.ts`, `drizzle/0001_security.sql` | tests/atms/workflow.test.ts<br>tests/e2e/flow.spec.ts |  |
| PRP-02 | Persetujuan proposal oleh orang berbeda dan pencatatan pengiriman manual | Berfungsi | `src/lib/proposals.ts` | tests/atms/workflow.test.ts<br>tests/e2e/flow.spec.ts | Tidak ada pengiriman otomatis ke klien, sesuai mandat |
| PRP-03 | Register pengungkapan data kepada klien | Berfungsi | `src/lib/proposals.ts` | tests/atms/workflow.test.ts |  |
| JDW-01 | Ketersediaan, permintaan, konfirmasi, dan penolakan jadwal bentrok | Berfungsi | `src/lib/assignments.ts` | tests/atms/workflow.test.ts<br>tests/e2e/flow.spec.ts |  |
| JDW-02 | Kalender untuk aplikasi lain | Sebagian | `src/app/api/kalender` | tests/e2e/pages.spec.ts | Unduhan .ics. Sinkron dua arah belum ada |
| JDW-03 | Penugasan baru dapat selesai pada hari terakhir pelatihan | Berfungsi | `drizzle/0001_security.sql` | tests/atms/workflow.test.ts<br>tests/e2e/flow.spec.ts |  |
| EVL-01 | Evaluasi multi-sumber, batas minimum responden, dan hak menanggapi | Berfungsi | `src/lib/assignments.ts` | tests/atms/workflow.test.ts<br>tests/e2e/flow.spec.ts |  |
| KTR-01 | Kontrak dan NDA dengan jawaban trainer yang tercatat | Sebagian | `src/lib/finance.ts` | tests/atms/workflow.test.ts<br>tests/e2e/flow.spec.ts | Persetujuan portal, belum tanda tangan elektronik tersertifikasi |
| KEU-01 | Tarif, tagihan, dan pembayaran dengan pemisahan tugas | Berfungsi | `src/lib/finance.ts`, `drizzle/0001_security.sql` | tests/atms/workflow.test.ts<br>tests/e2e/flow.spec.ts | Pembayaran hanya dicatat, tidak pernah dijalankan otomatis |
| KEU-02 | Kontribusi pendapatan pelatihan per trainer | Belum | `–` | Belum diuji | Menunggu data dari RTICORE |
| MAT-01 | Repositori materi dengan hak kekayaan intelektual | Berfungsi | `src/lib/resources.ts` | tests/atms/security.test.ts<br>tests/e2e/pages.spec.ts |  |
| PGB-01 | Rencana pengembangan dan pengingat sertifikasi | Berfungsi | `src/lib/jobs.ts`, `src/lib/resources.ts` | tests/atms/security.test.ts<br>tests/e2e/pages.spec.ts |  |
| AI-01 | Enam belas pemakaian Claude dengan skema keluaran dan tinjauan manusia | Sebagian | `src/lib/ai` | tests/atms/workflow.test.ts<br>tests/atms/security.test.ts | Diuji dengan layanan tiruan |
| AI-02 | Empat pemeriksaan lain memakai aturan pasti tanpa AI | Berfungsi | `src/lib/matching.ts`, `src/lib/jobs.ts` | tests/atms/workflow.test.ts |  |
| AI-03 | Redaksi, nama samaran, daftar kolom, dan penolakan klaim tanpa sumber | Berfungsi | `src/lib/ai/gateway.ts` | tests/atms/workflow.test.ts<br>tests/atms/security.test.ts |  |
| AI-04 | Batas biaya, batas harian, kill switch, dan versi prompt dua orang | Berfungsi | `src/lib/ai/gateway.ts` | tests/atms/workflow.test.ts<br>tests/atms/security.test.ts |  |
| PRV-01 | Pusat privasi: salinan data, koreksi, pembatasan, penghapusan, dan pengaduan | Berfungsi | `src/lib/privacy.ts` | tests/atms/workflow.test.ts<br>tests/e2e/flow.spec.ts |  |
| PRV-02 | Tenggat 3 x 24 jam untuk permintaan dan insiden | Berfungsi | `src/lib/privacy.ts` | tests/atms/workflow.test.ts |  |
| PRV-03 | Retensi, legal hold, dan penghapusan oleh dua orang | Berfungsi | `src/lib/privacy.ts`, `drizzle/0001_security.sql` | tests/atms/workflow.test.ts |  |
| PRV-04 | Gerbang tata kelola: DPIA, transfer, pemberitahuan privasi, dan retensi | Berfungsi | `src/lib/gates.ts` | tests/atms/workflow.test.ts<br>tests/atms/security.test.ts | Isinya menunggu persetujuan DPO, Legal, dan Management |
| KMN-01 | Dua belas peran, izin per peran, dan larangan rangkap jabatan | Berfungsi | `src/lib/rbac.ts` | tests/atms/security.test.ts |  |
| KMN-02 | Row Level Security pada semua tabel dengan peran runtime terbatas | Berfungsi | `drizzle/0001_security.sql`, `src/db/client.ts` | tests/atms/security.test.ts<br>scripts/restore-drill.sh |  |
| KMN-03 | MFA TOTP wajib untuk staf, kode pemulihan, dan batas percobaan | Berfungsi | `src/lib/auth.ts` | tests/atms/security.test.ts<br>tests/e2e/flow.spec.ts |  |
| KMN-04 | Enkripsi berkas dan data administratif, serta tautan berkas bertanda tangan | Berfungsi | `src/lib/crypto.ts`, `src/lib/files.ts` | tests/atms/security.test.ts<br>scripts/restore-drill.sh |  |
| KMN-05 | Pemeriksaan malware pada unggahan | Sebagian | `src/lib/files.ts` | tests/atms/security.test.ts | Pemeriksaan isi selalu aktif. Antivirus baru aktif bila server ClamAV tersedia |
| KMN-06 | Jejak audit berantai yang tidak dapat diubah | Berfungsi | `drizzle/0001_security.sql`, `src/lib/audit.ts` | tests/atms/workflow.test.ts<br>scripts/restore-drill.sh |  |
| INT-01 | API bertanda tangan untuk lima sistem RTI, mati secara bawaan | Sebagian | `src/lib/integration.ts` | tests/atms/security.test.ts | Belum disambungkan ke sistem mitra |
| NTF-01 | Antrean email dengan percobaan ulang dan templat dwibahasa | Berfungsi | `src/lib/jobs.ts`, `src/lib/notify.ts` | tests/atms/workflow.test.ts | SMTP RTI belum diisi |
| NTF-02 | WhatsApp resmi | Sebagian | `src/app/(atms)/app/notifikasi` | tests/e2e/pages.spec.ts | Teks siap kirim manual. WhatsApp Business API belum tersedia |
| UI-01 | Responsif di ponsel, tablet, dan laptop, serta WCAG 2.2 AA | Berfungsi | `src/app` | tests/e2e/pages.spec.ts | Diperiksa otomatis. Uji dengan pembaca layar dan pengguna nyata belum |
| OPS-01 | Cadangan dan pemulihan teruji | Berfungsi | `scripts/restore-drill.sh` | scripts/restore-drill.sh | Belum diuji pada Neon |
| OPS-02 | Migrasi berulang aman, health check, dan CI | Berfungsi | `scripts/migrate.ts`, `.github/workflows/verify.yml` | tests/atms/security.test.ts<br>scripts/restore-drill.sh |  |
