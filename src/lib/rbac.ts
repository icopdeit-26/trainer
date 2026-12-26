/** Sumber tunggal matriks peran. Skrip seed menyalinnya ke database; runtime dan Row Level Security membaca dari database. */
export const PERMISSIONS = {
  "invitations.read": "Melihat undangan", "invitations.write": "Membuat, mengirim, dan mencabut undangan",
  "trainers.read": "Melihat profil profesional trainer", "trainers.contact": "Melihat email dan nomor kontak trainer", "trainers.write": "Mengubah status hubungan trainer", "trainers.verify": "Memverifikasi profil, dokumen, dan kompetensi",
  "documents.professional": "Membuka dokumen profesional trainer", "taxonomy.write": "Mengelola taksonomi kompetensi",
  "cv.read": "Melihat CV", "cv.write": "Menyusun CV", "consents.read": "Melihat register persetujuan dan pengungkapan data",
  "requirements.read": "Melihat kebutuhan klien dan hasil matching", "requirements.write": "Mengelola kebutuhan klien", "matching.run": "Menjalankan matching trainer",
  "proposals.read": "Melihat proposal", "proposals.write": "Menyusun proposal dan meminta persetujuan CV", "proposals.approve": "Menyetujui proposal", "proposals.finalize": "Memfinalkan dan mencatat pengiriman proposal",
  "assignments.read": "Melihat jadwal dan penugasan", "assignments.write": "Mengelola jadwal dan penugasan",
  "evaluations.read": "Melihat evaluasi trainer", "evaluations.write": "Mencatat evaluasi trainer", "evaluations.verify": "Memverifikasi dan mengoreksi evaluasi", "development.write": "Mengelola rencana pengembangan",
  "contracts.read": "Melihat kontrak dan NDA", "contracts.write": "Mengelola kontrak dan NDA",
  "admin_data.read": "Melihat identitas legal, pajak, dan rekening", "admin_data.write": "Memverifikasi data administratif",
  "fees.read": "Melihat honorarium", "fees.write": "Mengusulkan tarif honorarium", "fees.approve": "Menyetujui tarif honorarium",
  "invoices.read": "Melihat tagihan dan pembayaran", "invoices.verify": "Memverifikasi tagihan dan pajak", "invoices.approve": "Menyetujui tagihan", "payments.record": "Mencatat pembayaran",
  "knowledge.read": "Melihat repositori materi", "knowledge.write": "Mengelola materi dan hak kekayaan intelektual",
  "ai.use": "Memakai asisten Claude", "ai.configure": "Mengelola prompt, anggaran, dan kill switch AI",
  "privacy.read": "Melihat register privasi", "privacy.write": "Menangani permintaan hak subjek data dan register privasi", "privacy.approve": "Menyetujui penilaian privasi dan penghapusan data",
  "incidents.read": "Melihat insiden", "incidents.write": "Menangani insiden",
  "notifications.read": "Melihat log notifikasi", "notifications.write": "Mengelola template dan kiriman manual", "reports.read": "Melihat dasbor dan laporan",
  "integrations.write": "Mengelola integrasi", "users.write": "Mengelola pengguna dan peran", "settings.write": "Mengubah pengaturan sistem", "audit.read": "Melihat jejak audit",
} as const;
export type Permission = keyof typeof PERMISSIONS;
export type Scope = "staff" | "trainer";
type Role = { name: string; description: string; scope: Scope; permissions: Permission[]; assignable?: false };

export const ROLES = {
  super_admin: { name: "Super Admin", scope: "staff", description: "Mengelola pengguna, peran, integrasi, dan pengaturan. Tidak dapat menyetujui proposal, honorarium, atau membuka rekening trainer.",
    permissions: ["invitations.read", "trainers.read", "taxonomy.write", "requirements.read", "proposals.read", "assignments.read", "notifications.read", "notifications.write", "reports.read", "integrations.write", "users.write", "settings.write", "audit.read", "ai.configure", "incidents.read", "incidents.write", "privacy.read"] },
  trainer_admin: { name: "Trainer Management Admin", scope: "staff", description: "Mengundang trainer, mendampingi onboarding, menyusun CV, kontrak, dan materi.",
    permissions: ["invitations.read", "invitations.write", "trainers.read", "trainers.contact", "trainers.write", "documents.professional", "taxonomy.write", "cv.read", "cv.write", "consents.read", "requirements.read", "assignments.read", "assignments.write", "evaluations.read", "development.write", "contracts.read", "contracts.write", "knowledge.read", "knowledge.write", "ai.use", "notifications.read", "notifications.write", "reports.read"] },
  trainer_verifier: { name: "Trainer Verifier", scope: "staff", description: "Memeriksa profil, dokumen, sertifikasi, dan tingkat kompetensi.",
    permissions: ["invitations.read", "trainers.read", "trainers.contact", "trainers.verify", "documents.professional", "cv.read", "evaluations.read", "ai.use", "reports.read"] },
  business_development: { name: "Business Development", scope: "staff", description: "Mencatat kebutuhan klien, menjalankan matching, dan memilih kandidat.",
    permissions: ["trainers.read", "cv.read", "requirements.read", "requirements.write", "matching.run", "proposals.read", "proposals.write", "assignments.read", "ai.use", "reports.read"] },
  proposal_officer: { name: "Proposal Officer", scope: "staff", description: "Menyusun proposal, meminta persetujuan CV, dan memfinalkan dokumen.",
    permissions: ["trainers.read", "cv.read", "cv.write", "consents.read", "requirements.read", "proposals.read", "proposals.write", "proposals.finalize", "ai.use", "reports.read"] },
  program_manager: { name: "Program Manager", scope: "staff", description: "Menjadwalkan, menugaskan, dan mengevaluasi trainer.",
    permissions: ["trainers.read", "trainers.contact", "requirements.read", "proposals.read", "assignments.read", "assignments.write", "evaluations.read", "evaluations.write", "development.write", "contracts.read", "knowledge.read", "ai.use", "reports.read"] },
  finance_officer: { name: "Finance Officer", scope: "staff", description: "Memverifikasi data pembayaran, pajak, dan tagihan, lalu mencatat pembayaran.",
    permissions: ["trainers.read", "trainers.contact", "assignments.read", "contracts.read", "admin_data.read", "admin_data.write", "fees.read", "fees.write", "invoices.read", "invoices.verify", "payments.record", "reports.read"] },
  management_approver: { name: "Management Approver", scope: "staff", description: "Menyetujui proposal, tarif, dan tagihan.",
    permissions: ["trainers.read", "cv.read", "requirements.read", "proposals.read", "proposals.approve", "assignments.read", "evaluations.read", "evaluations.verify", "contracts.read", "fees.read", "fees.approve", "invoices.read", "invoices.approve", "privacy.read", "privacy.approve", "reports.read"] },
  dpo: { name: "Data Protection Officer", scope: "staff", description: "Mengawasi privasi, permintaan hak subjek data, retensi, dan insiden data pribadi.",
    permissions: ["trainers.read", "trainers.contact", "consents.read", "privacy.read", "privacy.write", "incidents.read", "incidents.write", "notifications.read", "reports.read", "audit.read"] },
  internal_auditor: { name: "Internal Auditor", scope: "staff", description: "Akses baca untuk audit. Rekening dan pajak trainer tetap tertutup.",
    permissions: ["invitations.read", "trainers.read", "documents.professional", "cv.read", "consents.read", "requirements.read", "proposals.read", "assignments.read", "evaluations.read", "contracts.read", "fees.read", "invoices.read", "knowledge.read", "privacy.read", "incidents.read", "notifications.read", "reports.read", "audit.read"] },
  associate_trainer: { name: "Associate Trainer", scope: "trainer", description: "Mengelola profil, CV, jadwal, dan persetujuannya sendiri.", permissions: [], assignable: false },
  ai_service: { name: "AI Service Account", scope: "staff", description: "Identitas gateway Claude pada jejak audit. Tidak dapat dipakai masuk dan tidak memiliki akses database langsung.", permissions: [], assignable: false },
} satisfies Record<string, Role>;
export type RoleCode = keyof typeof ROLES;
export const ASSIGNABLE = (Object.keys(ROLES) as RoleCode[]).filter((c) => (ROLES[c] as Role).assignable !== false);

/** Kombinasi yang membuat satu orang dapat mengajukan sekaligus menyetujui, atau mengawasi pekerjaannya sendiri. */
export const CONFLICTING_ROLES: [RoleCode, RoleCode][] = [
  ["management_approver", "business_development"], ["management_approver", "proposal_officer"], ["management_approver", "finance_officer"], ["management_approver", "super_admin"], ["management_approver", "dpo"],
  ["finance_officer", "super_admin"], ["finance_officer", "trainer_admin"], ["trainer_verifier", "trainer_admin"], ["dpo", "super_admin"],
  ...(["super_admin", "trainer_admin", "trainer_verifier", "business_development", "proposal_officer", "program_manager", "finance_officer", "management_approver"] as RoleCode[]).map((r): [RoleCode, RoleCode] => ["internal_auditor", r]),
];
export function roleProblem(codes: RoleCode[]): string | null {
  if (codes.length === 0) return "Pilih minimal satu peran.";
  if (codes.some((c) => !ASSIGNABLE.includes(c))) return "Peran itu tidak dapat diberikan dari halaman ini.";
  const clash = CONFLICTING_ROLES.find(([a, b]) => codes.includes(a) && codes.includes(b));
  return clash ? `${ROLES[clash[0]].name} tidak boleh dirangkap dengan ${ROLES[clash[1]].name} (pemisahan tugas).` : null;
}
