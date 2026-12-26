import "server-only";
import { createHmac } from "node:crypto";
import { and, eq, sql } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "@/db/client";
import { clientRequirements, integrationConfigs, integrationEvents, trainerAssignments, trainerCertifications, trainerContacts, trainerProfiles, trainingEvents } from "@/db/schema";
import { cleanScores, recordEvaluation } from "./assignments";
import { audit } from "./audit";
import { safeEqual, sha256 } from "./crypto";
import { secret } from "./env";
import { nextNumber } from "./numbering";

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/), short = z.string().min(1).max(200);
const opportunity = z.object({ externalRef: short, clientName: short, industry: short, theme: short, objectives: z.string().max(4000).optional(), participants: short.optional(), startsOn: day.optional(), endsOn: day.optional(), location: short.optional(), method: z.enum(["offline", "online", "hybrid"]).default("offline"), durationHours: z.number().positive().max(2000).optional() }).strict();
const certification = z.object({ trainerEmail: z.email(), name: short, number: short, issuedOn: day, validUntil: day.nullable().default(null), verificationUrl: z.url({ protocol: /^https$/ }) }).strict();
const schedule = z.object({ assignmentNo: short, sessions: z.array(z.object({ title: short, startsAt: z.iso.datetime({ offset: true }), endsAt: z.iso.datetime({ offset: true }).optional(), location: short.optional() }).strict()).min(1).max(60) }).strict();
const evaluation = z.object({ assignmentNo: short, respondents: z.number().int().min(1).max(100_000), scores: z.record(z.string(), z.number().min(1).max(5)) }).strict();
type Handler = { schema: z.ZodType; run: (db: Db, source: string, data: never) => Promise<{ status: number; body: Record<string, unknown> }> };
const missing = { status: 404, body: { error: "assignment_not_found" } };
const HANDLERS: Record<string, Handler> = {
  opportunities: { schema: opportunity, run: async (db, source, d: z.infer<typeof opportunity>) => {
    const ref = `${source}:${d.externalRef}`, [seen] = await db.select({ no: clientRequirements.requirementNo }).from(clientRequirements).where(eq(clientRequirements.externalRef, ref));
    if (seen) return { status: 200, body: { requirementNo: seen.no, existing: true } };
    const { externalRef: _drop, participants, ...rest } = d; void _drop;
    const [r] = await db.insert(clientRequirements).values({ ...rest, participantsDescription: participants, requirementNo: await nextNumber(db, "requirement"), source, externalRef: ref }).returning();
    return { status: 201, body: { requirementNo: r!.requirementNo } };
  } },
  certifications: { schema: certification, run: async (db, source, d: z.infer<typeof certification>) => {
    const [t] = await db.select({ id: trainerContacts.trainerId }).from(trainerContacts).where(sql`lower(${trainerContacts.email}) = ${d.trainerEmail.toLowerCase()}`);
    if (!t) return { status: 404, body: { error: "trainer_not_found" } };
    const [old] = await db.select({ id: trainerCertifications.id }).from(trainerCertifications).where(and(eq(trainerCertifications.trainerId, t.id), eq(trainerCertifications.number, d.number)));
    // Status verifikasi tetap diputuskan verifikator, dengan tautan verifikasi dari sistem penerbit sebagai bukti.
    const v = { name: d.name, body: "RTI Institute", number: d.number, issuedOn: d.issuedOn, validUntil: d.validUntil, verificationUrl: d.verificationUrl, verificationNote: `Diterima dari ${source}` };
    if (old) await db.update(trainerCertifications).set({ ...v, updatedAt: new Date() }).where(eq(trainerCertifications.id, old.id)); else await db.insert(trainerCertifications).values({ ...v, trainerId: t.id });
    return { status: old ? 200 : 201, body: { accepted: true } };
  } },
  schedules: { schema: schedule, run: async (db, source, d: z.infer<typeof schedule>) => {
    const [a] = await db.select({ id: trainerAssignments.id }).from(trainerAssignments).where(eq(trainerAssignments.assignmentNo, d.assignmentNo));
    if (!a) return missing;
    await db.delete(trainingEvents).where(and(eq(trainingEvents.assignmentId, a.id), eq(trainingEvents.source, source)));
    await db.insert(trainingEvents).values(d.sessions.map((x) => ({ assignmentId: a.id, kind: "delivery", title: x.title, startsAt: new Date(x.startsAt), endsAt: x.endsAt ? new Date(x.endsAt) : null, location: x.location, source })));
    return { status: 200, body: { sessions: d.sessions.length } };
  } },
  evaluations: { schema: evaluation, run: async (db, source, d: z.infer<typeof evaluation>) => {
    const [a] = await db.select({ id: trainerAssignments.id }).from(trainerAssignments).where(eq(trainerAssignments.assignmentNo, d.assignmentNo));
    if (!a) return missing;
    const e = await recordEvaluation(db, { userId: null, name: `Integrasi ${source}` }, { assignmentId: a.id, source: "participant", scores: cleanScores(d.scores), sampleSize: d.respondents, comment: null });
    return { status: 201, body: { evaluationId: e.id, status: "submitted" } };
  } },
};
/** Setiap sistem hanya dapat mengirim jenis data yang memang dimilikinya. */
export const ALLOWED: Record<string, string[]> = { rtiinstitute: ["opportunities"], cert: ["certifications"], trainlive: ["schedules", "evaluations"], cams: ["schedules"], rticore: ["opportunities"] };
/** Kunci tiap sistem diturunkan dari satu rahasia induk, sehingga kebocoran satu sistem tidak membuka sistem lain. */
export const integrationKey = (source: string) => createHmac("sha256", secret("INTEGRATION_API_SECRET")).update(`atms:${source}`).digest("hex");
export const signature = (key: string, timestamp: string, body: string) => `sha256=${createHmac("sha256", key).update(`${timestamp}.${body}`).digest("hex")}`;
export function authentic(source: string, headers: Headers, body: string) {
  const ts = headers.get("x-rti-timestamp") ?? "";
  if (!/^\d{10}$/.test(ts) || Math.abs(Date.now() / 1000 - Number(ts)) > 300) return false;
  return safeEqual(headers.get("x-rti-signature") ?? "", signature(integrationKey(source), ts, body));
}
export const isEnabled = async (db: Db, code: string) => (await db.select({ on: integrationConfigs.enabled }).from(integrationConfigs).where(eq(integrationConfigs.code, code)))[0]?.on === true;
export async function receive(db: Db, source: string, kind: string, key: string, raw: string): Promise<{ status: number; body: Record<string, unknown> }> {
  if (!(await isEnabled(db, source))) return { status: 403, body: { error: "integration_disabled" } };
  if (!ALLOWED[source]?.includes(kind)) return { status: 404, body: { error: "unsupported_kind" } };
  await db.execute(sql`select pg_advisory_xact_lock(hashtextextended(${`${source}:${key}`}, 0))`);
  const hash = sha256(`${kind}:${raw}`), [seen] = await db.select().from(integrationEvents).where(and(eq(integrationEvents.integration, source), eq(integrationEvents.idempotencyKey, key)));
  if (seen) return seen.requestHash === hash ? { status: seen.status, body: { ...(seen.response as object), replayed: true } } : { status: 409, body: { error: "idempotency_key_reused" } };
  let json: unknown;
  try { json = JSON.parse(raw); } catch { return { status: 400, body: { error: "invalid_json" } }; }
  const h = HANDLERS[kind]!, parsed = h.schema.safeParse(json);
  if (!parsed.success) return { status: 422, body: { error: "invalid_payload", issues: parsed.error.issues.slice(0, 10).map((i) => ({ path: i.path.join("."), message: i.message })) } };
  const out = await h.run(db, source, parsed.data as never);
  if (out.status < 400) { await db.insert(integrationEvents).values({ integration: source, kind, idempotencyKey: key, requestHash: hash, status: out.status, response: out.body }); await audit(db, { userId: null, name: `Integrasi ${source}` }, `integration.${kind}`, "integration_events", key, out.body); }
  return out;
}
/** Hanya trainer aktif yang menyetujui publikasi, dan hanya kolom yang disebut pada teks persetujuan. */
export async function publishedTrainers(db: Db) {
  return (await db.execute<{ name: string; titles: string | null; headline: string | null; expertise: string[] }>(sql`select coalesce(t.professional_name, t.full_name) as name, t.titles, t.headline, array(select k.name from trainer_competencies c join competency_taxonomy k on k.id = c.competency_id where c.trainer_id = t.id and c.verified_level is not null and c.deleted_at is null order by c.verified_level desc, k.name limit 8) expertise
    from ${trainerProfiles} t where t.status = 'active' and t.deleted_at is null and consent_active(t.id, 'website_publication') order by 1`)).rows;
}
export const SCHEMAS = { opportunities: opportunity, certifications: certification, schedules: schedule, evaluations: evaluation } as const;
