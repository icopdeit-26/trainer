import "server-only";
import { and, desc, eq, sql } from "drizzle-orm";
import type { Db } from "@/db/client";
import { consentRecords, consentTexts, consentWithdrawals, privacyNotices, proposalCvApprovals } from "@/db/schema";
import { audit } from "./audit";
import type { Actor } from "./access";
import { UserError } from "./errors";
import { nextNumber } from "./numbering";
import { PURPOSES, type Purpose } from "./reference-data";

export async function currentNotice(db: Db) {
  const [n] = await db.select().from(privacyNotices).where(eq(privacyNotices.status, "published")).orderBy(desc(privacyNotices.publishedAt)).limit(1);
  return n ?? null;
}
export async function consentText(db: Db, purpose: Purpose) {
  const [t] = await db.select().from(consentTexts).where(and(eq(consentTexts.purpose, purpose), eq(consentTexts.active, true))).orderBy(desc(consentTexts.textVersion)).limit(1);
  if (!t) throw new Error(`Teks persetujuan ${purpose} belum tersedia.`);
  return t;
}
type Extra = { proposalId?: string; cvVersionId?: string; documentVersion?: string; recipient?: string; expiresAt?: Date };
/** Satu catatan untuk satu tujuan dan satu keputusan. Catatan tidak pernah diubah; penarikan disimpan terpisah. */
export async function recordConsent(db: Db, who: { userId: string; name: string }, trainerId: string, purpose: Purpose, decision: "granted" | "declined", evidence: Record<string, unknown>, extra: Extra = {}) {
  const text = await consentText(db, purpose), notice = await currentNotice(db);
  const [row] = await db.insert(consentRecords).values({ consentNo: await nextNumber(db, "consent"), trainerId, purpose, basis: text.basis, decision, noticeId: notice?.id ?? null, consentTextId: text.id, evidence, ...extra }).returning();
  await audit(db, who, `consent.${decision}`, "consent_records", row!.id, { purpose, consentNo: row!.consentNo, proposalId: extra.proposalId, documentVersion: extra.documentVersion });
  return row!;
}
export type ConsentState = { purpose: Purpose; optional: boolean; title: string; basis: string; body: string; active: boolean; last: typeof consentRecords.$inferSelect | null; withdrawnAt: Date | null };
export async function consentStates(db: Db, trainerId: string): Promise<ConsentState[]> {
  const records = await db.select({ c: consentRecords, w: consentWithdrawals.createdAt }).from(consentRecords).leftJoin(consentWithdrawals, eq(consentWithdrawals.consentId, consentRecords.id)).where(eq(consentRecords.trainerId, trainerId)).orderBy(desc(consentRecords.createdAt), desc(consentRecords.consentNo));
  const out: ConsentState[] = [];
  for (const purpose of Object.keys(PURPOSES) as Purpose[]) {
    if (purpose === "proposal_cv") continue;
    const text = await consentText(db, purpose), hit = records.find((r) => r.c.purpose === purpose);
    out.push({ purpose, optional: PURPOSES[purpose].optional, title: PURPOSES[purpose].title, basis: text.basis, body: text.body, active: hit ? hit.c.decision === "granted" && !hit.w && (!hit.c.expiresAt || hit.c.expiresAt > new Date()) : false, last: hit?.c ?? null, withdrawnAt: hit?.w ?? null });
  }
  return out;
}
export async function hasConsent(db: Db, trainerId: string, purpose: Purpose) {
  const { rows } = await db.execute<{ ok: boolean }>(sql`select consent_active(${trainerId}::uuid, ${purpose}) ok`);
  return rows[0]!.ok;
}
/** Penarikan langsung menghentikan pemakaian baru. Penggunaan sebelumnya masuk antrean tinjauan DPO. */
export async function withdrawConsent(db: Db, actor: Actor & { trainerId: string }, consentId: string, reason: string | null) {
  const [c] = await db.select().from(consentRecords).where(and(eq(consentRecords.id, consentId), eq(consentRecords.trainerId, actor.trainerId)));
  if (!c || c.decision !== "granted") throw new UserError("Persetujuan tidak ditemukan.");
  if (c.basis !== "consent") throw new UserError("Pemrosesan ini tidak didasarkan pada persetujuan. Ajukan pembatasan atau penghapusan lewat permintaan hak data.");
  await db.insert(consentWithdrawals).values({ consentId, trainerId: actor.trainerId, reason });
  if (c.purpose === "proposal_cv") await db.update(proposalCvApprovals).set({ status: "withdrawn", decidedAt: new Date() }).where(and(eq(proposalCvApprovals.consentId, consentId), eq(proposalCvApprovals.status, "approved")));
  await audit(db, actor, "consent.withdrawn", "consent_records", consentId, { purpose: c.purpose, consentNo: c.consentNo });
  return c;
}
