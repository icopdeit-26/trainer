/** Kesalahan yang aman ditampilkan ke pengguna. Kesalahan lain dicatat dan ditampilkan sebagai pesan umum. */
export class UserError extends Error {}

const DATABASE_MESSAGES: Record<string, string> = {
  segregation_of_duties: "Pengaju dan penyetuju harus orang yang berbeda.",
  verifier_must_be_actor: "Verifikasi harus dicatat atas nama Anda sendiri.",
  profile_field_restricted: "Bagian ini hanya dapat diubah oleh petugas RTI Institute.",
  profile_transition_invalid: "Status profil sudah berubah. Muat ulang halaman.",
  assignment_not_finished: "Penugasan baru dapat ditandai selesai pada hari terakhir pelatihan.",
  administrative_requires_engagement: "Data pajak dan rekening baru dapat diisi setelah ada kontrak atau penugasan.",
  cv_content_immutable: "Isi CV ini sudah terkunci. Buat versi baru untuk mengubahnya.",
  cv_transition_invalid: "Status CV sudah berubah. Muat ulang halaman.",
  cv_requires_trainer_approval: "CV hanya dapat disetujui oleh trainer pemiliknya.",
  cv_version_changed: "CV ini sudah berubah atau sudah diputuskan. Muat ulang halaman.",
  decision_belongs_to_trainer: "Keputusan ini hanya dapat dibuat oleh trainer yang bersangkutan.",
  consent_required: "Persetujuan tercatat diperlukan sebelum langkah ini.",
  proposal_transition_invalid: "Status proposal sudah berubah. Muat ulang halaman.",
  proposal_content_locked: "Isi proposal terkunci setelah disetujui. Kembalikan ke draf untuk mengubahnya.",
  approver_required: "Persetujuan pejabat berwenang diperlukan.",
  answer_transition_invalid: "Permintaan ini sudah dijawab atau tidak berlaku lagi.",
  assignment_transition_invalid: "Status penugasan sudah berubah. Muat ulang halaman.",
  assignment_conflict: "Trainer sudah memiliki penugasan terkonfirmasi pada tanggal yang sama.",
  date_range_invalid: "Tanggal selesai harus sama dengan atau setelah tanggal mulai.",
  fee_locked: "Tarif yang sudah disetujui tidak dapat diubah. Ajukan tarif baru.",
  invoice_locked: "Nilai tagihan terkunci setelah diverifikasi.",
  invoice_transition_invalid: "Status tagihan sudah berubah. Muat ulang halaman.",
  invoice_verification_invalid: "Nilai bersih harus sama dengan honorarium ditambah penggantian biaya dikurangi pajak.",
  payment_requires_approved_invoice: "Pembayaran hanya dapat dicatat untuk tagihan yang sudah disetujui, dengan nilai yang sama.",
  legal_hold_active: "Data ini sedang ditahan untuk kepentingan hukum (legal hold).",
  deletion_open_obligations: "Masih ada penugasan atau tagihan yang belum selesai.",
  deletion_not_approved: "Penghapusan belum disetujui oleh orang kedua.",
};
const CONSTRAINT_MESSAGES: Record<string, string> = {
  users_email: "Email sudah dipakai akun lain.",
  trainer_invitations_open_email: "Masih ada undangan aktif untuk email ini.",
  trainer_competencies_one: "Kompetensi ini sudah ada di profil.",
  proposal_candidates_active: "Trainer ini sudah menjadi kandidat pada proposal.",
  data_deletion_requests_open: "Sudah ada usulan penghapusan yang terbuka untuk data ini.",
  consent_withdrawals_consent_id_unique: "Persetujuan ini sudah ditarik.",
};
type PgLike = { code?: string; constraint?: string; message?: string; cause?: unknown };

export function explain(error: unknown): string {
  if (error instanceof UserError) return error.message;
  let e = error as PgLike;
  while (e && !e.code && e.cause) e = e.cause as PgLike;
  if (e?.code === "23505") return CONSTRAINT_MESSAGES[e.constraint ?? ""] ?? "Kode atau data yang sama sudah ada.";
  if (e?.code === "23503") return "Data masih terhubung dengan data lain.";
  if (e?.code === "42501") return "Anda tidak berwenang melakukan tindakan ini.";
  const blocked = /proposal_blocked: (.*)/.exec(e?.message ?? "");
  if (blocked) return `Proposal belum dapat dilanjutkan. ${blocked[1]}`;
  const known = Object.keys(DATABASE_MESSAGES).find((k) => e?.message?.includes(k));
  if (known) return DATABASE_MESSAGES[known]!;
  console.error(JSON.stringify({ level: "error", at: new Date().toISOString(), message: e?.message ?? String(error), code: e?.code }));
  return "Terjadi kesalahan pada sistem. Coba lagi, lalu hubungi administrator bila berulang.";
}
