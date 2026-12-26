import { ACADEMIES, academyByCode } from "./academies.ts";

/**
 * Isian form, pemeriksaan tiap langkah, dan penyusunannya menjadi data pendaftaran situs utama.
 * Berkas ini dipakai di browser, jadi tidak boleh memuat rahasia atau modul server.
 */
export const MAX_ACADEMIES = 3;
export const MIN_EXPERIENCE = 2;
export const MAX_EXPERIENCE = 4;
export const MAX_CERTIFICATES = 8;
export const MAX_CV_BYTES = 3 * 1024 * 1024;

export const STEPS = ["Data diri", "Keahlian", "Pengalaman", "Dokumen", "Periksa dan kirim"] as const;
export const LAST_STEP = STEPS.length;

export const JOBS = {
  employed: "Masih bekerja di bank atau lembaga lain",
  retired: "Purnabakti",
  independent: "Konsultan atau pengajar mandiri",
} as const;

export const LEVELS = [
  { name: "Basic", audience: "Officer, MT, dan staf baru" },
  { name: "Intermediate", audience: "RM, analis, dan supervisor" },
  { name: "Advanced", audience: "Kepala departemen, AVP, dan spesialis" },
  { name: "Executive", audience: "Direksi, komisaris, dan kepala divisi" },
] as const;

export const DELIVERY_MODES = { INHOUSE: "Tatap muka", ONLINE: "Online", HYBRID: "Hybrid" } as const;
export type DeliveryMode = keyof typeof DELIVERY_MODES;

export const MONTHS = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];

export interface Position { role: string; institution: string; from: string; to: string; current: boolean }
export interface Teaching { topic: string; organizer: string; year: string }
export interface Certificate { name: string; issuer: string; month: string; year: string; lifetime: boolean }

export interface Draft {
  salutation: "" | "Bapak" | "Ibu";
  name: string;
  email: string;
  whatsapp: string;
  city: string;
  job: "" | keyof typeof JOBS;
  needsPermission: "" | "ya" | "tidak";
  linkedinUrl: string;
  academies: string[];
  topics: string[];
  otherTopics: string;
  levels: string[];
  modes: DeliveryMode[];
  years: string;
  positions: Position[];
  neverTaught: boolean;
  teachings: Teaching[];
  certificates: Certificate[];
}

export const emptyPosition = (): Position => ({ role: "", institution: "", from: "", to: "", current: false });
export const emptyTeaching = (): Teaching => ({ topic: "", organizer: "", year: "" });
export const emptyCertificate = (): Certificate => ({ name: "", issuer: "", month: "", year: "", lifetime: false });

export const emptyDraft = (): Draft => ({
  salutation: "", name: "", email: "", whatsapp: "", city: "", job: "", needsPermission: "", linkedinUrl: "",
  academies: [], topics: [], otherTopics: "", levels: [], modes: [],
  years: "", positions: [emptyPosition()], neverTaught: false, teachings: [emptyTeaching()],
  certificates: [],
});

/** Pesan kesalahan per isian. Kuncinya sama dengan id elemen, supaya form bisa menuju isian pertama yang salah. */
export type FieldErrors = Record<string, string>;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const LINKEDIN = /^https:\/\/([a-z]{2,3}\.)?linkedin\.com\/in\/[^\s/?#]+\/?$/i;

/** Menerima "linkedin.com/in/nama" atau alamat lengkap dengan parameter, lalu merapikannya. */
export function normalizeLinkedin(value: string): string {
  const text = value.trim();
  if (!text) return "";
  try {
    const url = new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`);
    return `https://${url.host}${url.pathname}`;
  } catch {
    return text;
  }
}

const digits = (value: string) => value.replace(/\D/g, "");

function checkYear(value: string, thisYear: number): string {
  if (!/^\d{4}$/.test(value)) return "Tulis tahun dengan 4 angka, misalnya 2015.";
  const year = Number(value);
  return year < 1960 || year > thisYear ? `Isi tahun antara 1960 dan ${thisYear}.` : "";
}

export function checkStep(draft: Draft, step: number, now = new Date()): FieldErrors {
  const errors: FieldErrors = {};
  const need = (key: string, valid: boolean, message: string) => { if (!valid) errors[key] ??= message; };
  const thisYear = now.getFullYear();

  if (step === 1) {
    need("salutation", Boolean(draft.salutation), "Pilih Bapak atau Ibu.");
    need("name", draft.name.trim().length >= 3, "Tulis nama lengkap Anda.");
    need("email", EMAIL.test(draft.email.trim()), "Alamat email belum lengkap. Contoh: nama@email.com.");
    const phone = digits(draft.whatsapp).length;
    need("whatsapp", phone >= 9, "Nomornya kurang lengkap. Tulis semua angka, misalnya 0812 0000 0000.");
    need("whatsapp", phone <= 15, "Nomornya kelebihan angka. Periksa lagi.");
    need("whatsapp", /^\+?[\d\s()-]{9,20}$/.test(draft.whatsapp.trim()), "Nomor WhatsApp hanya boleh berisi angka.");
    need("city", draft.city.trim().length >= 2, "Tulis kota tempat tinggal Anda.");
    need("job", Boolean(draft.job), "Pilih salah satu.");
    if (draft.job === "employed") need("needsPermission", Boolean(draft.needsPermission), "Pilih Ya atau Tidak.");
    const linkedin = normalizeLinkedin(draft.linkedinUrl);
    need("linkedinUrl", !linkedin || LINKEDIN.test(linkedin), "Gunakan alamat profil Anda, misalnya linkedin.com/in/nama-anda.");
  }

  if (step === 2) {
    need("academies", draft.academies.length > 0, "Pilih minimal satu bidang.");
    need("academies", draft.academies.length <= MAX_ACADEMIES, "Pilih paling banyak tiga bidang.");
    need("topics", draft.topics.length > 0 || draft.otherTopics.trim().length >= 3, "Pilih minimal satu topik, atau tulis di Topik lain.");
    need("levels", draft.levels.length > 0, "Pilih minimal satu kelompok peserta.");
    need("modes", draft.modes.length > 0, "Pilih minimal satu cara mengajar.");
  }

  if (step === 3) {
    need("years", /^\d{1,2}$/.test(draft.years) && Number(draft.years) <= 60, "Tulis jumlah tahun, misalnya 18.");
    draft.positions.forEach((item, index) => {
      need(`position-${index}-role`, item.role.trim().length >= 3, "Tulis nama jabatannya.");
      const from = checkYear(item.from, thisYear);
      need(`position-${index}-from`, !from, from);
      if (item.current) return;
      const to = checkYear(item.to, thisYear);
      need(`position-${index}-to`, !to, to);
      need(`position-${index}-to`, Boolean(from) || Number(item.to) >= Number(item.from), "Tahun selesai tidak boleh sebelum tahun mulai.");
    });
    if (!draft.neverTaught) {
      draft.teachings.forEach((item, index) => {
        need(`teaching-${index}-topic`, item.topic.trim().length >= 3, "Tulis topiknya, atau centang belum pernah mengajar.");
        const year = checkYear(item.year, thisYear);
        need(`teaching-${index}-year`, !year, year);
      });
    }
    need("experience", experienceCount(draft) >= MIN_EXPERIENCE, "Isi minimal dua pengalaman. Tambahkan satu jabatan lagi.");
    need("experience", experienceCount(draft) <= MAX_EXPERIENCE, "Paling banyak empat pengalaman. Hapus yang kurang relevan.");
  }

  if (step === 4) {
    draft.certificates.forEach((item, index) => {
      need(`certificate-${index}-name`, item.name.trim().length >= 3, "Tulis nama sertifikatnya, atau hapus baris ini.");
      if (item.lifetime) return;
      const month = Number(item.month), year = Number(item.year);
      need(`certificate-${index}-expiry`, month >= 1 && month <= 12 && year >= 2000, "Pilih bulan dan tahun, atau centang berlaku seumur hidup.");
      need(`certificate-${index}-expiry`, year * 12 + month >= thisYear * 12 + now.getMonth() + 1, "Masa berlakunya sudah lewat. Cantumkan sertifikat yang masih berlaku.");
    });
  }
  return errors;
}

export const experienceCount = (draft: Draft) => draft.positions.length + (draft.neverTaught ? 0 : draft.teachings.length);

/** Langkah pertama yang belum lengkap, atau langkah terakhir bila semuanya sudah terisi. */
export function firstIncompleteStep(draft: Draft, now = new Date()): number {
  for (let step = 1; step < LAST_STEP; step++) if (Object.keys(checkStep(draft, step, now)).length) return step;
  return LAST_STEP;
}

const join = (...parts: string[]) => parts.map((part) => part.trim()).filter(Boolean).join(", ");

export const positionLine = (item: Position) =>
  join(item.role, item.institution, `${item.from} sampai ${item.current ? "sekarang" : item.to}`);
export const teachingLine = (item: Teaching) => join(`Mengajar ${item.topic.trim()}`, item.organizer, item.year);
export const certificateLine = (item: Certificate) =>
  join(item.name, item.issuer, item.lifetime ? "berlaku seumur hidup" : `berlaku sampai ${MONTHS[Number(item.month) - 1] ?? ""} ${item.year}`);

/** Topik milik bidang yang sudah dibatalkan tidak ikut dikirim. */
export const activeTopics = (draft: Draft) =>
  draft.academies.map((code) => ({ code, topics: (academyByCode(code)?.topics ?? []).filter((topic) => draft.topics.includes(topic)) }))
    .filter(({ topics }) => topics.length);

function buildNote(draft: Draft): string {
  const job = draft.job ? JOBS[draft.job] : "";
  const permission = draft.job === "employed" ? (draft.needsPermission === "ya" ? ", perlu izin kantor" : ", tidak perlu izin kantor") : "";
  return [
    `Sapaan: ${draft.salutation}`,
    `Pekerjaan: ${job}${permission}`,
    ...activeTopics(draft).map(({ code, topics }) => `Topik ${academyByCode(code)!.short}: ${topics.join(", ")}`),
    draft.otherTopics.trim() && `Topik lain: ${draft.otherTopics.trim()}`,
    `Peserta: ${LEVELS.map(({ name }) => name).filter((name) => draft.levels.includes(name)).join(", ")}`,
  ].filter(Boolean).join("\n");
}

export interface Consents { statementConsent: boolean; dataConsent: boolean; publicationConsent: boolean }

/** Menyusun isian menjadi bentuk yang diterima pendaftaran trainer di rtiinstitute.id. */
export function buildRegistration(draft: Draft, consents: Consents) {
  return {
    name: draft.name.trim(),
    headline: `${draft.positions[0].role.trim()}, ${Number(draft.years)} tahun di perbankan`,
    academyCodes: ACADEMIES.map(({ code }) => code).filter((code) => draft.academies.includes(code)),
    experience: [...draft.positions.map(positionLine), ...(draft.neverTaught ? [] : draft.teachings.map(teachingLine))],
    credentials: draft.certificates.map(certificateLine),
    email: draft.email.trim().toLowerCase(),
    whatsapp: draft.whatsapp.trim(),
    city: draft.city.trim(),
    deliveryModes: (Object.keys(DELIVERY_MODES) as DeliveryMode[]).filter((mode) => draft.modes.includes(mode)),
    linkedinUrl: normalizeLinkedin(draft.linkedinUrl),
    note: buildNote(draft),
    ...consents,
  };
}
