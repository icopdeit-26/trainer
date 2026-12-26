import "server-only";
import { and, asc, count, desc, eq, isNull, sql } from "drizzle-orm";
import type { PgColumn, PgTable } from "drizzle-orm/pg-core";
import { getTableColumns } from "drizzle-orm";
import { asSystem, type Db } from "@/db/client";
import { competencyAssessments, documentVerifications, profileReviews, trainerCertifications, trainerCompetencies, trainerContacts, trainerDocuments, trainerEducation, trainerEmployment, trainerExperiences, trainerProfiles } from "@/db/schema";
import { audit } from "./audit";
import type { Actor } from "./access";
import { env } from "./env";
import { UserError } from "./errors";
import { syncInvitation, normalizePhone } from "./invitations";
import { notifyTrainer } from "./notify";
import { readValue } from "./records";
import { AUDIENCE, MODES, RESOURCES, SERVICES, type FieldDef } from "./resources";

type Trainer = Actor & { trainerId: string };
export const STEPS = [
  { key: "pribadi", title: "Data diri", list: null }, { key: "pendidikan", title: "Pendidikan", list: "education" }, { key: "karier", title: "Pengalaman kerja", list: "employment" }, { key: "pelatihan", title: "Pelatihan dan proyek", list: "experiences" }, { key: "sertifikasi", title: "Sertifikasi", list: "certifications" },
  { key: "kompetensi", title: "Kompetensi", list: "skills" }, { key: "publikasi", title: "Publikasi", list: "publications" }, { key: "preferensi", title: "Preferensi mengajar", list: null }, { key: "persetujuan", title: "Persetujuan", list: null }, { key: "kirim", title: "Periksa dan kirim", list: null },
] as const;
export const PERSONAL: FieldDef[] = [
  { name: "fullName", label: "Nama lengkap", type: "text", required: true, max: 120 }, { name: "professionalName", label: "Nama profesional", type: "text", max: 120, hint: "Nama yang tampil di CV, bila berbeda." }, { name: "titles", label: "Gelar akademik dan profesional", type: "text", max: 160, hint: "Misalnya: S.E., M.M., CISA, CRISC" },
  { name: "photoFileId", label: "Foto profesional", type: "file", fileClass: "photo", hint: "Opsional. PNG atau JPG. Baru tampil di CV setelah Anda menyetujui penggunaannya." },
  { name: "phone", label: "Nomor WhatsApp", type: "text", max: 24, pattern: [/^[0-9+() -]{9,20}$/, "Nomor WhatsApp tidak valid."] }, { name: "city", label: "Kota domisili", type: "text", required: true, max: 80 }, { name: "country", label: "Negara domisili", type: "text", required: true, max: 80 },
  { name: "currentPosition", label: "Jabatan saat ini", type: "text", max: 160 }, { name: "currentOrganization", label: "Institusi saat ini", type: "text", max: 160 }, { name: "languages", label: "Bahasa yang dikuasai", type: "tags", hint: "Pisahkan dengan koma." },
  { name: "headline", label: "Headline profesional", type: "text", required: true, max: 180, hint: "Satu kalimat, misalnya: Praktisi manajemen risiko perbankan." }, { name: "headlineEn", label: "Headline dalam bahasa Inggris", type: "text", max: 180 }, { name: "linkedinUrl", label: "LinkedIn", type: "url" }, { name: "websiteUrl", label: "Website atau portofolio", type: "url" },
  { name: "summary", label: "Ringkasan profil", type: "textarea", required: true, hint: "60 sampai 120 kata tentang keahlian dan pengalaman utama Anda." }, { name: "summaryEn", label: "Ringkasan dalam bahasa Inggris", type: "textarea", hint: "Opsional. Dipakai untuk CV berbahasa Inggris." },
];
export const PREFERENCES: FieldDef[] = [
  { name: "deliveryModes", label: "Metode", type: "multi", options: MODES }, { name: "serviceTypes", label: "Jenis layanan", type: "multi", options: SERVICES }, { name: "audienceLevels", label: "Tingkat peserta", type: "multi", options: AUDIENCE },
  { name: "instructionLanguages", label: "Bahasa pengantar", type: "tags", hint: "Pisahkan dengan koma." }, { name: "industries", label: "Industri yang dikuasai", type: "tags", hint: "Misalnya: Perbankan, Asuransi, BUMN." }, { name: "travelReady", label: "Bersedia perjalanan dinas", type: "boolean" }, { name: "regions", label: "Wilayah penugasan", type: "tags", hint: "Misalnya: Jabodetabek, Jawa Timur, seluruh Indonesia." },
];
export async function loadProfile(db: Db, trainerId: string) {
  const [p] = await db.select().from(trainerProfiles).where(eq(trainerProfiles.id, trainerId));
  const [c] = await db.select().from(trainerContacts).where(eq(trainerContacts.trainerId, trainerId));
  return p ? { ...p, email: c?.email ?? null, phone: c?.phone ?? null } : null;
}
const EDITABLE = ["onboarding", "revision_required", "active", "submitted", "under_review"];
/** Simpan otomatis tidak menolak isian yang belum lengkap; kewajiban diperiksa saat profil dikirim. */
export async function saveProfile(db: Db, actor: Trainer, fields: FieldDef[], form: FormData, autosave: boolean) {
  const before = await loadProfile(db, actor.trainerId);
  if (!before || !EDITABLE.includes(before.status)) throw new UserError("Profil ini tidak dapat diubah saat ini.");
  const values: Record<string, unknown> = {};
  for (const f of fields) {
    if (autosave && f.type === "file") continue;
    if (!form.has(f.name) && !["boolean", "multi", "file"].includes(f.type)) continue;
    try { const v = await readValue(db, actor, autosave ? { ...f, required: false } : f, form, actor.trainerId); if (v !== undefined) values[f.name] = v; } catch (e) { if (!autosave) throw e; }
  }
  if (autosave) for (const k of ["fullName", "country"]) if (!values[k]) delete values[k];
  if ("phone" in values) { await db.update(trainerContacts).set({ phone: values.phone ? normalizePhone(String(values.phone)) : null, updatedAt: new Date() }).where(eq(trainerContacts.trainerId, actor.trainerId)); delete values.phone; }
  await db.update(trainerProfiles).set({ ...values, updatedAt: new Date(), lastActiveAt: new Date(), version: sql`${trainerProfiles.version} + 1` } as never).where(eq(trainerProfiles.id, actor.trainerId));
  const c = await refreshCompleteness(db, actor.trainerId);
  if (!autosave) await audit(db, actor, "profile.update", "trainer_profiles", actor.trainerId, { fields: Object.keys(values) });
  return c;
}
const has = async (db: Db, t: PgTable, trainerId: string) => { const c = getTableColumns(t) as Record<string, PgColumn>; return (await db.select({ n: count() }).from(t).where(and(eq(c.trainerId!, trainerId), isNull(c.deletedAt!))))[0]!.n; };
export async function completeness(db: Db, trainerId: string) {
  const p = (await loadProfile(db, trainerId))!;
  const n: number[] = [];
  for (const t of [trainerEducation, trainerEmployment, trainerExperiences, trainerCertifications, trainerCompetencies]) n.push(await has(db, t, trainerId));
  const [edu, emp, exp, cert, skill] = n;
  const checks: [label: string, ok: boolean, weight: number, required: boolean, step: string][] = [
    ["Kota domisili", !!p.city, 5, true, "pribadi"], ["Headline profesional", !!p.headline, 8, true, "pribadi"], ["Ringkasan profil", (p.summary ?? "").split(/\s+/).length >= 25, 12, true, "pribadi"], ["Bahasa yang dikuasai", p.languages.length > 0, 5, true, "pribadi"], ["Nomor WhatsApp", !!p.phone, 3, false, "pribadi"],
    ["Minimal satu riwayat pendidikan", edu! > 0, 12, true, "pendidikan"], ["Minimal satu pengalaman kerja", emp! > 0, 15, true, "karier"], ["Minimal satu pengalaman pelatihan atau proyek", exp! > 0, 12, false, "pelatihan"], ["Sertifikasi profesional", cert! > 0, 5, false, "sertifikasi"], ["Minimal satu kompetensi", skill! > 0, 13, true, "kompetensi"], ["Metode dan jenis layanan", p.deliveryModes.length > 0 && p.serviceTypes.length > 0, 10, true, "preferensi"],
  ];
  return { percent: checks.reduce((n, c) => n + (c[1] ? c[2] : 0), 0), missing: checks.filter((c) => !c[1]).map(([label, , , required, step]) => ({ label, required, step })) };
}
export async function refreshCompleteness(db: Db, trainerId: string) {
  const c = await completeness(db, trainerId);
  await db.update(trainerProfiles).set({ completeness: c.percent, lastActiveAt: new Date() }).where(eq(trainerProfiles.id, trainerId));
  const [p] = await db.select({ status: trainerProfiles.status }).from(trainerProfiles).where(eq(trainerProfiles.id, trainerId));
  if (p?.status === "onboarding") await syncInvitation(db, trainerId, "in_progress");
  return c;
}
export async function submitProfile(db: Db, actor: Trainer) {
  const c = await refreshCompleteness(db, actor.trainerId), need = c.missing.filter((m) => m.required);
  if (need.length) throw new UserError(`Lengkapi dulu: ${need.map((m) => m.label.toLowerCase()).join(", ")}.`);
  await db.update(trainerProfiles).set({ status: "submitted", submittedAt: new Date() }).where(eq(trainerProfiles.id, actor.trainerId));
  await audit(db, actor, "profile.submit", "trainer_profiles", actor.trainerId, { completeness: c.percent });
  await syncInvitation(db, actor.trainerId, "submitted");
}
export async function reviewProfile(db: Db, actor: Actor, trainerId: string, decision: "under_review" | "active" | "revision_required" | "rejected", note: string | null) {
  if (["revision_required", "rejected"].includes(decision) && !note) throw new UserError("Tuliskan catatan untuk trainer.");
  const done = await db.update(trainerProfiles).set({ status: decision, reviewedBy: actor.userId, reviewedAt: new Date(), reviewNote: note, updatedAt: new Date() }).where(eq(trainerProfiles.id, trainerId)).returning();
  if (!done.length) throw new UserError("Profil tidak ditemukan.");
  await db.insert(profileReviews).values({ trainerId, decision, note, reviewerId: actor.userId });
  await audit(db, actor, `profile.${decision}`, "trainer_profiles", trainerId, { note: Boolean(note) });
  const mail = { active: "profile.verified", revision_required: "profile.revision", rejected: "profile.rejected" }[decision as string];
  if (mail) await notifyTrainer(db, trainerId, { template: mail, key: `${mail}:${trainerId}:${Date.now()}`, vars: { nama: done[0]!.fullName, tautan: `${env.appUrl()}/portal` } });
  await syncInvitation(db, trainerId, decision === "active" ? "approved" : decision);
}
const VERIFIABLE: Record<string, PgTable> = { education: trainerEducation, employment: trainerEmployment, experiences: trainerExperiences, certifications: trainerCertifications, publications: RESOURCES.publications!.table, documents: trainerDocuments };
export async function verifyItem(db: Db, actor: Actor, entity: string, id: string, decision: "verified" | "rejected", note: string | null) {
  const t = VERIFIABLE[entity], cols = t && (getTableColumns(t) as Record<string, PgColumn>);
  if (!t || !cols) throw new UserError("Data tidak dikenal.");
  if (decision === "rejected" && !note) throw new UserError("Tuliskan alasan penolakan.");
  const [row] = (await db.update(t).set({ verificationStatus: decision, verifiedBy: actor.userId, verifiedAt: new Date(), verificationNote: note } as never).where(eq(cols.id!, id)).returning()) as { id: string; trainerId: string }[];
  if (!row) throw new UserError("Data tidak ditemukan.");
  await db.insert(documentVerifications).values({ trainerId: row.trainerId, entity, entityId: id, decision, note, verifierId: actor.userId });
  await audit(db, actor, `verification.${decision}`, entity, id, { trainerId: row.trainerId });
}
export async function verifySkill(db: Db, actor: Actor, id: string, level: number, method: string, evidence: string) {
  if (!Number.isInteger(level) || level < 1 || level > 5) throw new UserError("Pilih tingkat 1 sampai 5.");
  if (evidence.length < 5) throw new UserError("Tuliskan dasar penilaian.");
  const [row] = await db.update(trainerCompetencies).set({ verifiedLevel: level, verifiedBy: actor.userId, verifiedAt: new Date() }).where(eq(trainerCompetencies.id, id)).returning();
  if (!row) throw new UserError("Data tidak ditemukan.");
  await db.insert(competencyAssessments).values({ trainerId: row.trainerId, competencyId: row.competencyId, level, method, evidence, assessorId: actor.userId });
  await audit(db, actor, "competency.verify", "trainer_competencies", id, { trainerId: row.trainerId, level });
}
export async function setRelationship(db: Db, actor: Actor, trainerId: string, status: "active" | "inactive", reason: string) {
  if (reason.length < 10) throw new UserError("Tuliskan alasan minimal 10 huruf.");
  await db.update(trainerProfiles).set({ status, updatedAt: new Date() }).where(eq(trainerProfiles.id, trainerId));
  await db.insert(profileReviews).values({ trainerId, decision: status, note: reason, reviewerId: actor.userId });
  await audit(db, actor, `trainer.${status}`, "trainer_profiles", trainerId, { reason });
}
export const reviewHistory = (db: Db, trainerId: string) => db.select().from(profileReviews).where(eq(profileReviews.trainerId, trainerId)).orderBy(desc(profileReviews.createdAt)).limit(20);
export const onboardingReminders = () => asSystem(async (db) => {
  const rows = await db.select().from(trainerProfiles).where(and(eq(trainerProfiles.status, "onboarding"), isNull(trainerProfiles.deletedAt), sql`${trainerProfiles.lastActiveAt} < now() - interval '5 days'`, sql`${trainerProfiles.lastActiveAt} > now() - interval '60 days'`)).orderBy(asc(trainerProfiles.lastActiveAt)).limit(200);
  let n = 0;
  // Paling banyak satu pengingat per dua minggu per orang.
  for (const p of rows) if (await notifyTrainer(db, p.id, { template: "onboarding.reminder", key: `onboarding:${p.id}:${Math.floor(Date.now() / (14 * 86_400_000))}`, vars: { nama: p.fullName, persen: String(p.completeness), tautan: `${env.appUrl()}/portal/profil` } })) n++;
  return n;
});
