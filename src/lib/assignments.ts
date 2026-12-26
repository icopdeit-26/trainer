import "server-only";
import { and, asc, desc, eq, gte, inArray, lte } from "drizzle-orm";
import type { Db } from "@/db/client";
import { assignmentConfirmations, trainerAssignments, trainerAvailability, trainerEvaluations, trainerProfiles, trainingEvents } from "@/db/schema";
import { audit } from "./audit";
import type { Actor } from "./access";
import { env } from "./env";
import { UserError } from "./errors";
import { addDays, fmtRange, fromLocal } from "./labels";
import { notifyTrainer } from "./notify";
import { nextNumber } from "./numbering";
import { getSetting } from "./settings";

type Trainer = Actor & { trainerId: string };
export type Assignment = typeof trainerAssignments.$inferSelect;
const link = () => `${env.appUrl()}/portal/penugasan`;
const tell = async (db: Db, a: Assignment, template: string, extra: Record<string, string> = {}, key = "") => { const [t] = await db.select({ name: trainerProfiles.fullName }).from(trainerProfiles).where(eq(trainerProfiles.id, a.trainerId)); return notifyTrainer(db, a.trainerId, { template, key: `${template}:${a.id}:${key || a.version}`, vars: { nama: t!.name, nomor: a.assignmentNo, jadwal: fmtRange(a.startsOn, a.endsOn), tautan: link(), ...extra } }); };
export type AssignmentInput = { trainerId: string; proposalId: string | null; title: string; clientName: string; role: string; startsOn: string; endsOn: string; mode: string; location: string | null; instructions: string | null; replacesId?: string | null; externalRef?: string | null };

/** Jadwal yang bentrok ditampilkan sebelum permintaan dikirim dan diperiksa lagi oleh database saat dikonfirmasi. */
export async function clashes(db: Db, trainerId: string, from: string, to: string, except?: string) {
  const a = (await db.select().from(trainerAssignments).where(and(eq(trainerAssignments.trainerId, trainerId), inArray(trainerAssignments.status, ["accepted", "confirmed"]), lte(trainerAssignments.startsOn, to), gte(trainerAssignments.endsOn, from)))).filter((x) => x.id !== except).map((x) => `${x.assignmentNo}, ${fmtRange(x.startsOn, x.endsOn)}`);
  const u = (await db.select().from(trainerAvailability).where(and(eq(trainerAvailability.trainerId, trainerId), eq(trainerAvailability.status, "unavailable"), lte(trainerAvailability.startsOn, to), gte(trainerAvailability.endsOn, from)))).map((x) => `Tidak tersedia, ${fmtRange(x.startsOn, x.endsOn)}`);
  return [...a, ...u];
}
export async function requestAssignment(db: Db, actor: Actor, i: AssignmentInput) {
  if (!i.title || !i.clientName || !/^\d{4}-\d\d-\d\d$/.test(i.startsOn) || !/^\d{4}-\d\d-\d\d$/.test(i.endsOn)) throw new UserError("Lengkapi judul, klien, dan tanggal.");
  const [t] = await db.select({ status: trainerProfiles.status }).from(trainerProfiles).where(eq(trainerProfiles.id, i.trainerId));
  if (t?.status !== "active") throw new UserError("Hanya trainer aktif yang dapat ditugaskan.");
  const bad = await clashes(db, i.trainerId, i.startsOn, i.endsOn);
  if (bad.length) throw new UserError(`Jadwal trainer bentrok: ${bad.join("; ")}.`);
  const [a] = await db.insert(trainerAssignments).values({ ...i, assignmentNo: await nextNumber(db, "assignment"), preparationDue: addDays(i.startsOn, -7), evaluationDue: addDays(i.endsOn, 7), createdBy: actor.userId }).returning();
  await tell(db, a!, "assignment.request");
  await audit(db, actor, "assignment.request", "trainer_assignments", a!.id, { assignmentNo: a!.assignmentNo, trainerId: i.trainerId });
  return a!;
}
export async function answerAssignment(db: Db, actor: Trainer, id: string, accept: boolean, note: string | null, evidence: Record<string, unknown>) {
  if (!accept && !note) throw new UserError("Tuliskan alasan agar tim dapat mencari pengganti.");
  const [a] = await db.update(trainerAssignments).set({ status: accept ? "accepted" : "declined", statusNote: note, updatedAt: new Date() }).where(and(eq(trainerAssignments.id, id), eq(trainerAssignments.trainerId, actor.trainerId), eq(trainerAssignments.status, "requested"))).returning();
  if (!a) throw new UserError("Permintaan ini sudah dijawab atau tidak berlaku lagi.");
  await db.insert(assignmentConfirmations).values({ assignmentId: id, trainerId: actor.trainerId, decision: accept ? "accepted" : "declined", note, evidence: { ...evidence, startsOn: a.startsOn, endsOn: a.endsOn } });
  await audit(db, actor, accept ? "assignment.accept" : "assignment.decline", "trainer_assignments", id, { assignmentNo: a.assignmentNo });
}
const clearCalendar = (db: Db, id: string) => db.delete(trainerAvailability).where(eq(trainerAvailability.assignmentId, id));
export async function confirmAssignment(db: Db, actor: Actor, id: string) {
  const [a] = await db.update(trainerAssignments).set({ status: "confirmed", confirmedBy: actor.userId, updatedAt: new Date() }).where(and(eq(trainerAssignments.id, id), eq(trainerAssignments.status, "accepted"))).returning();
  if (!a) throw new UserError("Trainer belum menerima penugasan ini.");
  await clearCalendar(db, id);
  await db.insert(trainerAvailability).values({ trainerId: a.trainerId, startsOn: a.startsOn, endsOn: a.endsOn, status: "confirmed", note: a.assignmentNo, assignmentId: id, createdBy: actor.userId });
  await db.delete(trainingEvents).where(and(eq(trainingEvents.assignmentId, id), eq(trainingEvents.source, "system")));
  await db.insert(trainingEvents).values([{ assignmentId: id, kind: "preparation", title: "Batas penyerahan materi", startsAt: fromLocal(`${a.preparationDue ?? a.startsOn}T17:00`), source: "system" }, { assignmentId: id, kind: "delivery", title: a.title, startsAt: fromLocal(`${a.startsOn}T09:00`), endsAt: fromLocal(`${a.endsOn}T17:00`), location: a.location, source: "system" }, { assignmentId: id, kind: "evaluation", title: "Batas evaluasi", startsAt: fromLocal(`${a.evaluationDue ?? a.endsOn}T17:00`), source: "system" }]);
  await tell(db, a, "assignment.confirmed");
  await audit(db, actor, "assignment.confirm", "trainer_assignments", id, { assignmentNo: a.assignmentNo });
}
/** Perubahan jadwal membatalkan kesediaan lama, jadi trainer diminta menjawab lagi. */
export async function reschedule(db: Db, actor: Actor, id: string, startsOn: string, endsOn: string, reason: string) {
  const [old] = await db.select().from(trainerAssignments).where(eq(trainerAssignments.id, id));
  if (!old || !["requested", "accepted", "confirmed"].includes(old.status)) throw new UserError("Penugasan ini tidak dapat dijadwalkan ulang.");
  const bad = await clashes(db, old.trainerId, startsOn, endsOn, id);
  if (bad.length) throw new UserError(`Jadwal trainer bentrok: ${bad.join("; ")}.`);
  await clearCalendar(db, id);
  await db.delete(trainingEvents).where(and(eq(trainingEvents.assignmentId, id), eq(trainingEvents.source, "system")));
  const [a] = await db.update(trainerAssignments).set({ status: "requested", startsOn, endsOn, preparationDue: addDays(startsOn, -7), evaluationDue: addDays(endsOn, 7), statusNote: reason, version: old.version + 1, updatedAt: new Date() }).where(eq(trainerAssignments.id, id)).returning();
  await tell(db, a!, "assignment.changed", { perubahan: `jadwal menjadi ${fmtRange(startsOn, endsOn)}` });
  await audit(db, actor, "assignment.reschedule", "trainer_assignments", id, { from: [old.startsOn, old.endsOn], to: [startsOn, endsOn], reason });
}
export async function cancelAssignment(db: Db, actor: Actor, id: string, reason: string) {
  const [a] = await db.update(trainerAssignments).set({ status: "cancelled", statusNote: reason, updatedAt: new Date() }).where(and(eq(trainerAssignments.id, id), inArray(trainerAssignments.status, ["requested", "accepted", "confirmed"]))).returning();
  if (!a) throw new UserError("Penugasan ini tidak dapat dibatalkan.");
  await clearCalendar(db, id);
  await tell(db, a, "assignment.changed", { perubahan: "penugasan dibatalkan" }, "cancel");
  await audit(db, actor, "assignment.cancel", "trainer_assignments", id, { reason });
}
export async function completeAssignment(db: Db, actor: Actor, id: string) {
  const [a] = await db.update(trainerAssignments).set({ status: "completed", updatedAt: new Date() }).where(and(eq(trainerAssignments.id, id), eq(trainerAssignments.status, "confirmed"))).returning();
  if (!a) throw new UserError("Hanya penugasan terkonfirmasi yang dapat diselesaikan.");
  await audit(db, actor, "assignment.complete", "trainer_assignments", id, { assignmentNo: a.assignmentNo });
}
export async function setAvailability(db: Db, actor: Trainer, startsOn: string, endsOn: string, status: string, note: string | null) {
  if (!["available", "tentative", "unavailable"].includes(status) || !/^\d{4}-\d\d-\d\d$/.test(startsOn) || !/^\d{4}-\d\d-\d\d$/.test(endsOn) || endsOn < startsOn) throw new UserError("Periksa tanggal dan status.");
  await db.insert(trainerAvailability).values({ trainerId: actor.trainerId, startsOn, endsOn, status, note, createdBy: actor.userId });
  await audit(db, actor, "availability.set", "trainer_availability", actor.trainerId, { startsOn, endsOn, status });
}
export async function removeAvailability(db: Db, actor: Trainer, id: string) {
  const done = await db.delete(trainerAvailability).where(and(eq(trainerAvailability.id, id), eq(trainerAvailability.trainerId, actor.trainerId), inArray(trainerAvailability.status, ["available", "tentative", "unavailable"]))).returning({ id: trainerAvailability.id });
  if (!done.length) throw new UserError("Jadwal dari penugasan tidak dapat dihapus di sini.");
}

/* ───── Evaluasi ───── */
export const INDICATORS: Record<string, string> = { mastery: "Penguasaan materi", facilitation: "Kemampuan fasilitasi", cases: "Relevansi studi kasus", clarity: "Kejelasan komunikasi", engagement: "Keterlibatan peserta", punctuality: "Ketepatan waktu", material: "Kualitas materi", professionalism: "Profesionalisme", deliverables: "Pemenuhan deliverables", participant_satisfaction: "Kepuasan peserta", client_satisfaction: "Kepuasan klien", compliance: "Kepatuhan administratif" };
export const averageOf = (s: Record<string, number>) => { const v = Object.values(s); return v.length ? Math.round((v.reduce((a, b) => a + b, 0) / v.length) * 100) / 100 : 0; };
export function cleanScores(raw: Record<string, unknown>): Record<string, number> {
  const out: Record<string, number> = {};
  for (const [k, v] of Object.entries(raw)) if (k in INDICATORS && v !== "" && v !== null) { const n = Number(v); if (!(n >= 1 && n <= 5)) throw new UserError(`${INDICATORS[k]} harus bernilai 1 sampai 5.`); out[k] = n; }
  if (Object.keys(out).length < 3) throw new UserError("Isi minimal tiga indikator.");
  return out;
}
export async function recordEvaluation(db: Db, who: { userId: string | null; name: string }, i: { assignmentId: string; source: string; scores: Record<string, number>; sampleSize: number; comment: string | null }) {
  const [a] = await db.select().from(trainerAssignments).where(eq(trainerAssignments.id, i.assignmentId));
  if (!a || !["confirmed", "completed"].includes(a.status)) throw new UserError("Evaluasi hanya untuk penugasan yang terkonfirmasi atau selesai.");
  const [e] = await db.insert(trainerEvaluations).values({ ...i, trainerId: a.trainerId, average: averageOf(i.scores), createdBy: who.userId }).returning();
  await audit(db, who, "evaluation.record", "trainer_evaluations", e!.id, { assignmentNo: a.assignmentNo, source: i.source });
  return e!;
}
export async function decideEvaluation(db: Db, actor: Actor, id: string, decision: "verified" | "rejected", note: string | null) {
  const [e] = await db.select().from(trainerEvaluations).where(eq(trainerEvaluations.id, id));
  if (!e || !["submitted", "disputed"].includes(e.status)) throw new UserError("Evaluasi ini sudah diputuskan.");
  if ((decision === "rejected" || e.status === "disputed") && !note) throw new UserError("Tuliskan dasar keputusan.");
  await db.update(trainerEvaluations).set({ status: decision, verifiedBy: actor.userId, verifiedAt: new Date(), reviewNote: note }).where(eq(trainerEvaluations.id, id));
  if (decision === "verified" && e.source !== "self") { const [a] = await db.select().from(trainerAssignments).where(eq(trainerAssignments.id, e.assignmentId)); if (a) await tell(db, a, "evaluation.ready", { tautan: `${env.appUrl()}/portal/evaluasi` }, `eval:${id}`); }
  await audit(db, actor, `evaluation.${decision}`, "trainer_evaluations", id, { note });
}
export async function respondEvaluation(db: Db, actor: Trainer, id: string, response: string, dispute: boolean) {
  if (response.length < 10) throw new UserError("Tuliskan tanggapan minimal 10 huruf.");
  const done = await db.update(trainerEvaluations).set({ response, respondedAt: new Date(), ...(dispute ? { status: "disputed" } : {}) }).where(and(eq(trainerEvaluations.id, id), eq(trainerEvaluations.trainerId, actor.trainerId))).returning({ id: trainerEvaluations.id });
  if (!done.length) throw new UserError("Evaluasi tidak ditemukan.");
  await audit(db, actor, dispute ? "evaluation.dispute" : "evaluation.respond", "trainer_evaluations", id);
}
/** Hanya evaluasi terverifikasi. Evaluasi peserta di bawah jumlah minimum ditampilkan, tetapi tidak dihitung. */
export async function performance(db: Db, trainerId: string) {
  const min = Number(await getSetting(db, "evaluation.min_sample"));
  const rows = await db.select({ e: trainerEvaluations, no: trainerAssignments.assignmentNo, title: trainerAssignments.title, endsOn: trainerAssignments.endsOn }).from(trainerEvaluations).innerJoin(trainerAssignments, eq(trainerAssignments.id, trainerEvaluations.assignmentId)).where(eq(trainerEvaluations.trainerId, trainerId)).orderBy(desc(trainerAssignments.endsOn), asc(trainerEvaluations.source));
  const counted = rows.filter(({ e }) => e.status === "verified" && e.source !== "self" && (e.source !== "participant" || e.sampleSize >= min)), n = counted.reduce((x, r) => x + r.e.sampleSize, 0);
  const by = Object.keys(INDICATORS).map((k) => { const v = counted.filter((r) => k in (r.e.scores as object)); const w = v.reduce((x, r) => x + r.e.sampleSize, 0); return { key: k, name: INDICATORS[k]!, value: w ? v.reduce((x, r) => x + (r.e.scores as Record<string, number>)[k]! * r.e.sampleSize, 0) / w : null }; }).filter((x) => x.value !== null) as { key: string; name: string; value: number }[];
  const trend = [...new Map(counted.map((r) => [r.no, { label: r.no, endsOn: r.endsOn, value: 0 }])).values()].map((t) => { const v = counted.filter((r) => r.no === t.label); return { ...t, value: v.reduce((x, r) => x + r.e.average, 0) / v.length }; }).sort((a, b) => (a.endsOn < b.endsOn ? -1 : 1));
  return { rows, min, average: n ? counted.reduce((x, r) => x + r.e.average * r.e.sampleSize, 0) / n : null, samples: n, by, trend };
}
