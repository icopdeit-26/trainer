export const LABELS: Record<string, string> = {
  active: "Aktif", inactive: "Tidak aktif", draft: "Draf", archived: "Diarsipkan", published: "Terbit", open: "Dibuka", closed: "Ditutup",
  sent: "Terkirim", opened: "Dibuka penerima", activated: "Terverifikasi", in_progress: "Sedang diisi", submitted: "Diajukan", under_review: "Ditinjau", approved: "Disetujui", revision_required: "Perlu revisi", rejected: "Ditolak", expired: "Kedaluwarsa", revoked: "Dicabut",
  onboarding: "Mengisi profil", unverified: "Belum diverifikasi", verified: "Terverifikasi", invited: "Diundang", disabled: "Dinonaktifkan",
  awaiting_trainer: "Menunggu trainer", revision_requested: "Diminta revisi", declined: "Ditolak trainer", superseded: "Digantikan versi baru", discarded: "Dibuang",
  selected: "Dipilih", availability_requested: "Menunggu konfirmasi jadwal", confirmed: "Terkonfirmasi", replaced: "Diganti", requested: "Menunggu jawaban", revision: "Diminta revisi", withdrawn: "Ditarik", granted: "Disetujui", pending: "Menunggu ditinjau", reviewed: "Sudah ditinjau",
  management_review: "Menunggu persetujuan manajemen", finalized: "Final", won: "Menang", lost: "Tidak menang", cancelled: "Dibatalkan", fulfilled: "Terpenuhi",
  accepted: "Diterima", completed: "Selesai", disputed: "Disanggah", planned: "Direncanakan", declared: "Dideklarasikan", cleared: "Tidak ada konflik", conflict: "Konflik aktif", ended: "Berakhir", terminated: "Diakhiri",
  proposed: "Diusulkan", paid: "Dibayar", executed: "Dilaksanakan", received: "Diterima", resolved: "Diselesaikan",
  queued: "Antre", held: "Tertahan", failed: "Gagal", dead: "Gagal permanen", manual: "Kirim manual", done: "Selesai", running: "Berjalan", blocked: "Diblokir kebijakan", awaiting_review: "Menunggu ditinjau",
  available: "Tersedia", tentative: "Tersedia sementara", reserved: "Dicadangkan", unavailable: "Tidak tersedia", on_assignment: "Sedang bertugas", unknown: "Belum diisi",
  offline: "Tatap muka", online: "Daring", hybrid: "Hibrida", public: "Pelatihan publik", inhouse: "In-house training", workshop: "Workshop", coaching: "Executive coaching", mentoring: "Mentoring", consulting: "Konsultasi", assessment: "Asesmen", certification_prep: "Persiapan sertifikasi", training: "Pelatihan", project: "Proyek", speaking: "Narasumber",
  staff: "Staf", supervisor: "Supervisor", manager: "Manajer", executive: "Eksekutif", mixed: "Campuran", trainer: "Trainer", facilitator: "Fasilitator", lead: "Trainer utama", co: "Co-trainer", moderator: "Moderator", coach: "Coach", assessor: "Asesor", consultant: "Konsultan", expert: "Subject matter expert", speaker: "Narasumber",
  associate: "Associate trainer", partner: "Mitra", d3: "Diploma", s1: "Sarjana", profession: "Profesi", s2: "Magister", s3: "Doktor", publication: "Publikasi", award: "Penghargaan",
  executive_profile: "Executive Trainer Profile (1 halaman)", standard: "Standard Professional CV", detailed: "Detailed Professional CV", proposal: "Proposal-specific CV", consultant_profile: "Consultant Profile", sme_profile: "Subject Matter Expert Profile", id: "Indonesia", en: "Inggris", bilingual: "Dwibahasa",
  client: "Klien", participant: "Peserta", program_manager: "Program Manager", self: "Evaluasi diri",
  agreement: "Perjanjian associate trainer", code_of_conduct: "Kode etik", ip_agreement: "Perjanjian kekayaan intelektual", assignment_letter: "Surat tugas", sow: "Statement of work", fee_agreement: "Perjanjian honorarium",
  hour: "per jam", day: "per hari", per_project: "per proyek", jabodetabek: "Jabodetabek", outside: "Luar Jabodetabek", overseas: "Luar negeri",
  tot: "Train the Trainer", cpd: "Continuing Professional Development", competency_gap: "Penutupan kesenjangan kompetensi", certification: "Pembaruan sertifikasi", peer_review: "Peer review", cofacilitation: "Co-facilitation", sharing: "Knowledge sharing", new_program: "Pengembangan program baru", research: "Riset dan inovasi",
  syllabus: "Silabus", deck: "Materi presentasi", workbook: "Workbook peserta", case_study: "Studi kasus", question_bank: "Bank soal", trainer_guide: "Panduan trainer", notes: "Catatan fasilitator", video: "Video", paper: "Riset atau publikasi",
  rti: "Milik RTI Institute", joint: "Dikembangkan bersama", third_party: "Lisensi pihak ketiga", internal: "Internal", confidential: "Rahasia", professional: "Profesional", copyrighted: "Hak cipta dilindungi", licensed: "Berlisensi", open_license: "Lisensi terbuka",
  access: "Akses data", correction: "Perbaikan data", copy: "Salinan data", portability: "Portabilitas data", restriction: "Penghentian atau pembatasan pemrosesan", objection: "Keberatan atas keputusan otomatis", deletion: "Penghapusan data", complaint: "Pengaduan", consent_withdrawal: "Penarikan persetujuan",
  ropa: "Kegiatan pemrosesan (ROPA)", processor: "Prosesor data", transfer: "Transfer lintas negara", dpia: "Penilaian dampak (DPIA)", risk: "Risiko privasi", low: "Rendah", medium: "Sedang", high: "Tinggi", critical: "Kritis",
  detection: "Deteksi", triage: "Triase", containment: "Pembatasan", investigation: "Investigasi", impact_assessment: "Penilaian dampak", notification: "Pemberitahuan", recovery: "Pemulihan", post_review: "Tinjauan pascainsiden",
  contract_basis: "Pelaksanaan perjanjian", consent: "Persetujuan", legal_obligation: "Kewajiban hukum", legitimate_interest: "Kepentingan yang sah", anonymize: "Anonimkan", delete: "Hapus", review: "Tinjau berkala", email: "Email", whatsapp: "WhatsApp manual", both: "Email dan WhatsApp manual", operational: "Operasional", marketing: "Pemasaran", preparation: "Persiapan materi", delivery: "Pelaksanaan", evaluation: "Evaluasi",
  cv_legacy: "CV lama", degree: "Ijazah", certificate: "Sertifikat", evidence: "Bukti pengalaman", identity: "Dokumen identitas", tax: "Dokumen pajak", bank: "Bukti rekening", other: "Lainnya", sharing_register: "Pembagian data",
};
export const label = (value: string | null | undefined) => (value ? (LABELS[value] ?? value) : "–");
export const LEVELS = ["", "Awareness", "Foundation", "Practitioner", "Advanced", "Subject Matter Expert"];
export const levelName = (n: number | null | undefined) => (n ? `${n}. ${LEVELS[n]}` : "–");
const GOOD = new Set(["active", "published", "confirmed", "completed", "approved", "accepted", "granted", "verified", "resolved", "paid", "won", "finalized", "available", "cleared", "executed", "done", "activated", "sent", "fulfilled"]);
const WAIT = new Set(["submitted", "under_review", "awaiting_trainer", "requested", "availability_requested", "management_review", "pending", "opened", "in_progress", "onboarding", "queued", "held", "manual", "proposed", "received", "awaiting_review", "tentative", "reserved", "unverified", "revision_required", "revision_requested", "revision", "invited", "disputed", "declared", "running"]);
const BAD = new Set(["rejected", "revoked", "expired", "declined", "withdrawn", "failed", "dead", "blocked", "conflict", "unavailable", "disabled", "critical", "terminated"]);
export const tone = (v: string) => (GOOD.has(v) ? "text-ok" : WAIT.has(v) ? "text-warn" : BAD.has(v) ? "text-bad" : "text-muted");

const JKT = "Asia/Jakarta";
const parse = (v: string | Date) => (typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) ? new Date(`${v}T00:00:00+07:00`) : new Date(v));
export const fmtDate = (v: string | Date | null | undefined, locale = "id-ID") => (v ? new Intl.DateTimeFormat(locale, { day: "numeric", month: "long", year: "numeric", timeZone: JKT }).format(parse(v)) : "–");
export const fmtRange = (from: string, to: string | null | undefined, locale = "id-ID") =>
  to && to !== from ? new Intl.DateTimeFormat(locale, { day: "numeric", month: "long", year: "numeric", timeZone: JKT }).formatRange(parse(from), parse(to)).replace(/\u2009/g, "") : fmtDate(from, locale);
export const fmtDateShort = (v: string | Date | null | undefined) => (v ? new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric", timeZone: JKT }).format(parse(v)) : "–");
export const fmtDateTime = (v: string | Date | null | undefined) => (v ? new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: JKT }).format(parse(v)) + " WIB" : "–");
export const fmtMoney = (v: number | null | undefined) => (v === null || v === undefined ? "–" : new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(v));
export const fmtNumber = (v: number | null | undefined, digits = 0) => (v === null || v === undefined || Number.isNaN(v) ? "–" : new Intl.NumberFormat("id-ID", { maximumFractionDigits: digits }).format(v));
export const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: JKT }).format(new Date());
/** Nilai input datetime-local dianggap waktu Jakarta. */
export const fromLocal = (v: string) => new Date(`${v}:00+07:00`);
export const toLocal = (v: Date | string | null) => (v ? new Date(new Date(v).getTime() + 7 * 3_600_000).toISOString().slice(0, 16) : "");
export const addMonths = (day: string, months: number) => {
  const [y, m, d] = day.split("-").map(Number) as [number, number, number];
  const last = new Date(Date.UTC(y, m - 1 + months + 1, 0)).getUTCDate();
  return new Date(Date.UTC(y, m - 1 + months, Math.min(d, last))).toISOString().slice(0, 10);
};
export const addDays = (day: string, n: number) => new Date(Date.parse(`${day}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
export const daysAgo = (n: number) => new Date(Date.now() - n * 86_400_000);
