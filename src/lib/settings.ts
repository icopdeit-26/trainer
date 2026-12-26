import "server-only";
import type { Db } from "@/db/client";
import { systemSettings } from "@/db/schema";

const num = (min: number, max: number) => (v: string) => (/^\d+(\.\d+)?$/.test(v) && Number(v) >= min && Number(v) <= max ? null : `Isi angka ${min} sampai ${max}.`);
type Def = { default: string; label: string; group: string; check?: (v: string) => string | null };
export const SETTINGS = {
  "org.controller": { default: "PT Riset Teknologi Indonesia (RTI Institute)", label: "Badan hukum pengendali data pribadi", group: "Organisasi" },
  "org.privacy_contact": { default: "", label: "Kontak petugas pelindungan data (email atau telepon)", group: "Organisasi" },
  "org.contact_whatsapp": { default: "6287883336017", label: "Nomor WhatsApp resmi, format 62…", group: "Organisasi", check: (v) => (/^62\d{8,13}$/.test(v) ? null : "Pakai format 62 tanpa tanda baca.") },
  "invitation.valid_days": { default: "7", label: "Masa berlaku undangan (hari)", group: "Undangan", check: num(1, 60) },
  "invitation.reminder_days": { default: "3", label: "Jarak pengingat undangan (hari)", group: "Undangan", check: num(1, 30) },
  "invitation.max_reminders": { default: "2", label: "Pengingat paling banyak per undangan", group: "Undangan", check: num(0, 5) },
  "cv.proposal_consent_days": { default: "90", label: "Masa berlaku persetujuan CV per proposal (hari)", group: "CV dan proposal", check: num(1, 365) },
  "evaluation.min_sample": { default: "5", label: "Jumlah responden minimum agar evaluasi peserta dihitung", group: "Evaluasi", check: num(1, 100) },
  "match.competency": { default: "30", label: "Kesesuaian kompetensi", group: "Bobot matching (total 100)", check: num(0, 100) },
  "match.industry": { default: "20", label: "Pengalaman industri", group: "Bobot matching (total 100)", check: num(0, 100) },
  "match.training": { default: "15", label: "Pengalaman pelatihan relevan", group: "Bobot matching (total 100)", check: num(0, 100) },
  "match.certification": { default: "10", label: "Sertifikasi", group: "Bobot matching (total 100)", check: num(0, 100) },
  "match.availability": { default: "10", label: "Ketersediaan", group: "Bobot matching (total 100)", check: num(0, 100) },
  "match.performance": { default: "10", label: "Evaluasi kinerja", group: "Bobot matching (total 100)", check: num(0, 100) },
  "match.budget": { default: "5", label: "Kesesuaian anggaran", group: "Bobot matching (total 100)", check: num(0, 100) },
  "ai.enabled": { default: "off", label: "Claude AI (on atau off). Off adalah kill switch.", group: "Claude AI", check: (v) => (["on", "off"].includes(v) ? null : "Isi on atau off.") },
  "ai.monthly_budget_usd": { default: "25", label: "Batas biaya per bulan (USD)", group: "Claude AI", check: num(0, 10000) },
  "ai.daily_requests_per_user": { default: "40", label: "Permintaan per pengguna per hari", group: "Claude AI", check: num(1, 1000) },
} satisfies Record<string, Def>;
export type SettingKey = keyof typeof SETTINGS;
export async function getSettings(db: Db): Promise<Record<SettingKey, string>> {
  const saved = new Map((await db.select().from(systemSettings)).map((r) => [r.key, r.value]));
  return Object.fromEntries(Object.entries(SETTINGS).map(([k, d]) => [k, typeof saved.get(k) === "string" ? saved.get(k) : d.default])) as Record<SettingKey, string>;
}
export const getSetting = async (db: Db, key: SettingKey) => (await getSettings(db))[key];
