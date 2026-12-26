import "server-only";
import { and, desc, eq, inArray, isNull, lt, sql } from "drizzle-orm";
import { getTableColumns } from "drizzle-orm";
import type { PgColumn, PgTable } from "drizzle-orm/pg-core";
import * as s from "@/db/schema";
import { asSystem, type Db } from "@/db/client";
import { audit, SYSTEM } from "./audit";
import type { Actor } from "./access";
import { env } from "./env";
import { UserError } from "./errors";
import { unsealJson } from "./crypto";
import { label } from "./labels";
import { notify, notifyTrainer } from "./notify";
import { nextNumber } from "./numbering";
import { getSettings } from "./settings";

const HOUR = 3_600_000;
export const DSR_KINDS = ["access", "correction", "copy", "restriction", "deletion", "objection", "portability", "complaint"] as const;
/** Batas 3 x 24 jam dipakai untuk semua jenis supaya tidak ada permintaan yang tertinggal. Legal dapat menyesuaikannya per jenis. */
export async function openRequest(db: Db, actor: Actor & { trainerId: string }, kind: string, description: string | null) {
  if (!(DSR_KINDS as readonly string[]).includes(kind)) throw new UserError("Pilih jenis permintaan.");
  const [r] = await db.insert(s.dataSubjectRequests).values({ caseNo: await nextNumber(db, "dsr"), trainerId: actor.trainerId, kind, description, identityCheck: actor.mfaEnabled ? "Sesi portal dengan verifikasi dua langkah" : "Sesi portal dengan kata sandi", dueAt: new Date(Date.now() + 72 * HOUR) }).returning();
  await audit(db, actor, "dsr.open", "data_subject_requests", r!.id, { caseNo: r!.caseNo, kind });
  return r!;
}
export async function resolveRequest(db: Db, actor: Actor, id: string, status: "in_progress" | "resolved" | "rejected", resolution: string | null) {
  if (status !== "in_progress" && (resolution ?? "").length < 10) throw new UserError("Tuliskan penyelesaian beserta dasarnya.");
  const [r] = await db.update(s.dataSubjectRequests).set({ status, handledBy: actor.userId, ...(status === "in_progress" ? {} : { resolution, resolvedAt: new Date() }) }).where(and(eq(s.dataSubjectRequests.id, id), inArray(s.dataSubjectRequests.status, ["received", "in_progress"]))).returning();
  if (!r) throw new UserError("Permintaan ini sudah ditutup.");
  const [t] = await db.select({ name: s.trainerProfiles.fullName }).from(s.trainerProfiles).where(eq(s.trainerProfiles.id, r.trainerId));
  await notifyTrainer(db, r.trainerId, { template: "privacy.update", key: `dsr:${id}:${status}`, vars: { nama: t?.name ?? "", nomor: r.caseNo, status: label(status).toLowerCase(), tautan: `${env.appUrl()}/portal/privasi` } });
  await audit(db, actor, `dsr.${status}`, "data_subject_requests", id, { caseNo: r.caseNo });
}
const EXPORT: Record<string, PgTable> = { kontak: s.trainerContacts, pendidikan: s.trainerEducation, pengalaman_kerja: s.trainerEmployment, pelatihan_dan_proyek: s.trainerExperiences, sertifikasi: s.trainerCertifications, publikasi: s.trainerPublications, kompetensi: s.trainerCompetencies, penilaian_kompetensi: s.competencyAssessments, dokumen: s.trainerDocuments, cv: s.trainerCvVersions, persetujuan: s.consentRecords, penarikan_persetujuan: s.consentWithdrawals, pengungkapan_data: s.dataDisclosures, ketersediaan: s.trainerAvailability, penugasan: s.trainerAssignments, evaluasi: s.trainerEvaluations, pengembangan: s.trainerDevelopmentPlans, perjanjian: s.trainerContracts, nda: s.trainerNda, benturan_kepentingan: s.conflictOfInterest, tarif: s.trainerFeeRates, tagihan: s.trainerInvoices, pembayaran: s.trainerPayments, hasil_matching: s.trainerMatchingResults, pemrosesan_ai: s.aiProcessingJobs, permintaan_hak_data: s.dataSubjectRequests };
/** Salinan data dalam JSON yang dapat dibaca mesin. Hasil matching ikut disertakan karena berupa penilaian otomatis atas trainer. */
export async function exportData(trainerId: string) {
  return asSystem(async (db) => {
    const [p] = await db.select().from(s.trainerProfiles).where(eq(s.trainerProfiles.id, trainerId)), out: Record<string, unknown> = { dibuat: new Date().toISOString(), pengendali: (await getSettings(db))["org.controller"], profil: p };
    for (const [k, t] of Object.entries(EXPORT)) { const c = getTableColumns(t) as Record<string, PgColumn>; out[k] = await db.select().from(t).where(and(eq(c.trainerId!, trainerId), c.status && k === "perjanjian" ? sql`${c.status} <> 'draft'` : undefined)); }
    const [a] = await db.select().from(s.trainerAdministrative).where(eq(s.trainerAdministrative.trainerId, trainerId));
    if (a) out.data_administratif = unsealJson(a.sealed, `administrative:${trainerId}`);
    return out;
  });
}

/* ───── Retensi ───── */
/** Hanya mengusulkan. Penghapusan tetap memerlukan persetujuan orang kedua dan berhenti bila ada legal hold. */
export async function retentionScan(db: Db) {
  const policies = await db.select().from(s.dataRetentionPolicies).where(eq(s.dataRetentionPolicies.validated, true));
  const propose = async (policyCode: string, entity: string, rows: { id: string; label: string }[], days: number) => { let n = 0; for (const r of rows) { const { rowCount } = await db.insert(s.dataDeletionRequests).values({ policyCode, entity, entityId: r.id, label: r.label, method: "anonymize", reason: `Melewati masa simpan ${days} hari` }).onConflictDoNothing(); n += rowCount ?? 0; } return n; };
  let total = 0;
  for (const p of policies) {
    if (!p.days) continue;
    const before = new Date(Date.now() - p.days * 24 * HOUR);
    if (p.code === "INVITATION_EXPIRED") total += await propose(p.code, "trainer_invitations", (await db.select({ id: s.trainerInvitations.id, label: s.trainerInvitations.invitationNo }).from(s.trainerInvitations).where(and(inArray(s.trainerInvitations.status, ["expired", "revoked"]), isNull(s.trainerInvitations.deletedAt), lt(s.trainerInvitations.updatedAt, before)))), p.days);
    if (p.code === "ONBOARDING_ABANDONED") total += await propose(p.code, "trainer_profiles", (await db.select({ id: s.trainerProfiles.id, label: s.trainerProfiles.trainerNo }).from(s.trainerProfiles).where(and(eq(s.trainerProfiles.status, "onboarding"), isNull(s.trainerProfiles.deletedAt), lt(s.trainerProfiles.lastActiveAt, before)))), p.days);
    if (p.code === "PROFILE_INACTIVE") total += await propose(p.code, "trainer_profiles", (await db.select({ id: s.trainerProfiles.id, label: s.trainerProfiles.trainerNo }).from(s.trainerProfiles).where(and(inArray(s.trainerProfiles.status, ["inactive", "rejected"]), isNull(s.trainerProfiles.deletedAt), lt(s.trainerProfiles.updatedAt, before)))), p.days);
  }
  return total;
}
export async function proposeDeletion(db: Db, actor: Actor, trainerId: string, reason: string) {
  const [t] = await db.select({ no: s.trainerProfiles.trainerNo }).from(s.trainerProfiles).where(eq(s.trainerProfiles.id, trainerId));
  if (!t || reason.length < 10) throw new UserError("Tuliskan dasar penghapusan minimal 10 huruf.");
  await db.insert(s.dataDeletionRequests).values({ entity: "trainer_profiles", entityId: trainerId, label: t.no, method: "anonymize", reason, requestedBy: actor.userId });
  await audit(db, actor, "deletion.propose", "trainer_profiles", trainerId, { reason });
}
export async function decideDeletion(db: Db, actor: Actor, id: string, approve: boolean) {
  const [r] = await db.update(s.dataDeletionRequests).set(approve ? { status: "approved", approvedBy: actor.userId, approvedAt: new Date() } : { status: "rejected" }).where(and(eq(s.dataDeletionRequests.id, id), eq(s.dataDeletionRequests.status, "proposed"))).returning();
  if (!r) throw new UserError("Usulan ini sudah diputuskan.");
  await audit(db, actor, approve ? "deletion.approve" : "deletion.reject", r.entity, r.entityId, { label: r.label });
}
export async function executeDeletion(db: Db, actor: Actor, id: string) {
  const { rows } = await db.execute<{ e: Record<string, unknown> }>(sql`select execute_deletion(${id}::uuid) e`);
  await audit(db, actor, "deletion.execute", "data_deletion_requests", id, rows[0]!.e);
}
export async function placeHold(db: Db, actor: Actor, trainerId: string, reason: string) {
  if (reason.length < 10) throw new UserError("Tuliskan dasar penahanan minimal 10 huruf.");
  await db.insert(s.legalHolds).values({ trainerId, reason, placedBy: actor.userId });
  await audit(db, actor, "legal_hold.place", "trainer_profiles", trainerId, { reason });
}
export async function releaseHold(db: Db, actor: Actor, id: string) {
  const [h] = await db.update(s.legalHolds).set({ releasedAt: new Date(), releasedBy: actor.userId }).where(and(eq(s.legalHolds.id, id), isNull(s.legalHolds.releasedAt))).returning();
  if (!h) throw new UserError("Penahanan sudah dilepas.");
  await audit(db, actor, "legal_hold.release", "trainer_profiles", h.trainerId);
}

/* ───── Insiden ───── */
export const STAGES = ["detection", "triage", "containment", "investigation", "impact_assessment", "notification", "recovery", "post_review"];
type Incident = typeof s.securityIncidents.$inferSelect;
export async function openIncident(db: Db, who: { userId: string | null; name: string }, i: { title: string; severity: string; description: string; personalData: boolean; detectedAt: Date }) {
  if (i.title.length < 5 || i.description.length < 10) throw new UserError("Isi judul dan uraian kejadian.");
  const [r] = await db.insert(s.securityIncidents).values({ ...i, incidentNo: await nextNumber(db, "incident"), createdBy: who.userId }).returning();
  await db.insert(s.incidentEvents).values({ incidentId: r!.id, stage: "detection", note: i.description, actorId: who.userId });
  await audit(db, who, "incident.open", "security_incidents", r!.id, { incidentNo: r!.incidentNo, severity: i.severity });
  return r!;
}
export async function advanceIncident(db: Db, actor: Actor, id: string, stage: string, note: string, patch: Partial<Pick<Incident, "dataAffected" | "subjectsAffected" | "impact" | "rootCause" | "correctiveAction">> & { confirmed?: boolean; authorityNotified?: boolean; subjectsNotified?: boolean; close?: boolean }) {
  const [i] = await db.select().from(s.securityIncidents).where(eq(s.securityIncidents.id, id));
  if (!i || i.closedAt) throw new UserError("Insiden ini sudah ditutup.");
  if (!STAGES.includes(stage) || note.length < 5) throw new UserError("Pilih tahap dan tuliskan catatan.");
  const { confirmed, authorityNotified, subjectsNotified, close, ...fields } = patch, now = new Date(), next = { ...i, ...Object.fromEntries(Object.entries(fields).filter(([, v]) => v !== null && v !== undefined)) };
  if (close && (!next.rootCause || !next.correctiveAction)) throw new UserError("Isi akar masalah dan tindakan perbaikan sebelum menutup.");
  if (close && i.personalData && i.confirmedAt && !(i.authorityNotifiedAt || authorityNotified)) throw new UserError("Pemberitahuan kepada lembaga belum dicatat.");
  await db.update(s.securityIncidents).set({ stage, dataAffected: next.dataAffected, subjectsAffected: next.subjectsAffected, impact: next.impact, rootCause: next.rootCause, correctiveAction: next.correctiveAction, ...(confirmed && !i.confirmedAt ? { personalData: true, confirmedAt: now, notifyDueAt: new Date(now.getTime() + 72 * HOUR) } : {}), ...(authorityNotified ? { authorityNotifiedAt: i.authorityNotifiedAt ?? now } : {}), ...(subjectsNotified ? { subjectsNotifiedAt: i.subjectsNotifiedAt ?? now } : {}), ...(close ? { closedAt: now } : {}) }).where(eq(s.securityIncidents.id, id));
  await db.insert(s.incidentEvents).values({ incidentId: id, stage, note, actorId: actor.userId });
  await audit(db, actor, close ? "incident.close" : "incident.advance", "security_incidents", id, { stage, confirmed, authorityNotified, subjectsNotified });
}
/** Mengantrekan pemberitahuan tertulis kepada trainer terdampak dengan unsur yang diwajibkan. */
export async function notifySubjects(db: Db, actor: Actor, id: string, trainerNos: string[], handling: string) {
  const [i] = await db.select().from(s.securityIncidents).where(eq(s.securityIncidents.id, id)), cfg = await getSettings(db);
  if (!i?.confirmedAt || !i.dataAffected) throw new UserError("Tetapkan kegagalan pelindungan data dan data yang terdampak lebih dulu.");
  const list = await db.select({ id: s.trainerProfiles.id, name: s.trainerProfiles.fullName, email: s.trainerContacts.email }).from(s.trainerProfiles).innerJoin(s.trainerContacts, eq(s.trainerContacts.trainerId, s.trainerProfiles.id)).where(inArray(s.trainerProfiles.trainerNo, trainerNos));
  if (!list.length || list.length !== new Set(trainerNos).size) throw new UserError("Sebagian nomor trainer tidak ditemukan.");
  for (const t of list) await notify(db, { template: "incident.subject", to: t.email, trainerId: t.id, key: `incident:${id}:${t.id}`, vars: { nama: t.name, data: i.dataAffected, kejadian: `${i.detectedAt.toISOString()}. ${i.description}`, penanganan: handling, kontak: cfg["org.privacy_contact"], tautan: `${env.appUrl()}/portal/privasi` } });
  await advanceIncident(db, actor, id, "notification", `Pemberitahuan diantrekan untuk ${list.length} trainer.`, { subjectsNotified: true });
}
export const incidentLog = (db: Db, id: string) => db.select().from(s.incidentEvents).where(eq(s.incidentEvents.incidentId, id)).orderBy(desc(s.incidentEvents.createdAt));
export { SYSTEM };
