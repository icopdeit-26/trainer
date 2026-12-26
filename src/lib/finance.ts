import "server-only";
import { and, eq } from "drizzle-orm";
import type { Db } from "@/db/client";
import { trainerAdministrative, trainerAssignments, trainerContracts, trainerInvoices, trainerNda, trainerPayments, trainerProfiles } from "@/db/schema";
import { audit } from "./audit";
import type { Actor } from "./access";
import { canonical, sealJson, sha256, unsealJson } from "./crypto";
import { env } from "./env";
import { UserError } from "./errors";
import { notifyTrainer } from "./notify";
import { nextNumber } from "./numbering";

type Trainer = Actor & { trainerId: string };
export const ADMIN_FIELDS = { legalName: "Nama legal untuk kontrak", address: "Alamat korespondensi", taxStatus: "Status perpajakan", npwp: "NPWP", bankName: "Nama bank", accountNumber: "Nomor rekening", accountHolder: "Nama pemilik rekening" } as const;
export type AdminData = Partial<Record<keyof typeof ADMIN_FIELDS, string>>;
const ctx = (trainerId: string) => `administrative:${trainerId}`;
export async function saveAdministrative(db: Db, actor: Trainer, data: AdminData) {
  if (!data.legalName || !data.bankName || !data.accountHolder || !/^\d{6,20}$/.test(data.accountNumber ?? "")) throw new UserError("Isi nama legal, bank, pemilik rekening, dan nomor rekening berupa angka.");
  if (data.npwp && !/^\d{15,16}$/.test(data.npwp.replace(/\D/g, ""))) throw new UserError("NPWP berisi 15 atau 16 angka.");
  const values = { sealed: sealJson(data, ctx(actor.trainerId)), accountHint: `•••• ${data.accountNumber!.slice(-4)}`, status: "submitted", verifiedBy: null, verifiedAt: null, updatedAt: new Date() };
  const [old] = await db.select({ id: trainerAdministrative.id }).from(trainerAdministrative).where(eq(trainerAdministrative.trainerId, actor.trainerId));
  if (old) await db.update(trainerAdministrative).set(values).where(eq(trainerAdministrative.id, old.id)); else await db.insert(trainerAdministrative).values({ ...values, trainerId: actor.trainerId, basis: "contract_basis" });
  await audit(db, actor, "administrative.save", "trainer_administrative", actor.trainerId);
}
/** Setiap pembukaan data oleh Finance meninggalkan jejak audit. */
export async function openAdministrative(db: Db, actor: Actor, trainerId: string) {
  const [r] = await db.select().from(trainerAdministrative).where(eq(trainerAdministrative.trainerId, trainerId));
  if (!r) return null;
  if (actor.scope === "staff") await audit(db, actor, "administrative.view", "trainer_administrative", trainerId);
  return { ...r, data: unsealJson<AdminData>(r.sealed, ctx(trainerId)) };
}
export async function verifyAdministrative(db: Db, actor: Actor, trainerId: string) {
  await db.update(trainerAdministrative).set({ status: "verified", verifiedBy: actor.userId, verifiedAt: new Date() }).where(eq(trainerAdministrative.trainerId, trainerId));
  await audit(db, actor, "administrative.verify", "trainer_administrative", trainerId);
}
export async function submitInvoice(db: Db, actor: Trainer, i: { assignmentId: string; gross: number; reimbursement: number; trainerReference: string | null; note: string | null; fileId: string | null }) {
  const [a] = await db.select().from(trainerAssignments).where(and(eq(trainerAssignments.id, i.assignmentId), eq(trainerAssignments.trainerId, actor.trainerId)));
  if (!a || a.status !== "completed") throw new UserError("Tagihan dapat diajukan setelah penugasan selesai.");
  const [dup] = await db.select({ status: trainerInvoices.status }).from(trainerInvoices).where(and(eq(trainerInvoices.assignmentId, a.id), eq(trainerInvoices.trainerId, actor.trainerId)));
  if (dup && dup.status !== "rejected") throw new UserError("Penugasan ini sudah memiliki tagihan.");
  if (!(i.gross > 0)) throw new UserError("Isi nilai honorarium.");
  const [row] = await db.insert(trainerInvoices).values({ ...i, invoiceNo: await nextNumber(db, "invoice"), trainerId: actor.trainerId, createdBy: actor.userId }).returning();
  await audit(db, actor, "invoice.submit", "trainer_invoices", row!.id, { invoiceNo: row!.invoiceNo });
}
/** Sistem tidak menghitung pajak sendiri: Finance memasukkan nilai potongan beserta dasarnya. */
export async function verifyInvoice(db: Db, actor: Actor, id: string, tax: number, taxNote: string) {
  const [i] = await db.select().from(trainerInvoices).where(eq(trainerInvoices.id, id));
  if (!i) throw new UserError("Tagihan tidak ditemukan.");
  if (taxNote.length < 5) throw new UserError("Tuliskan dasar perhitungan pajak.");
  if (tax < 0 || tax > i.gross) throw new UserError("Potongan pajak tidak valid.");
  await db.update(trainerInvoices).set({ status: "verified", taxWithheld: tax, net: i.gross + i.reimbursement - tax, taxNote, verifiedBy: actor.userId, verifiedAt: new Date() }).where(eq(trainerInvoices.id, id));
  await audit(db, actor, "invoice.verify", "trainer_invoices", id, { invoiceNo: i.invoiceNo });
}
export async function decideInvoice(db: Db, actor: Actor, id: string, approve: boolean, note: string | null) {
  if (!approve && !note) throw new UserError("Tuliskan alasan penolakan.");
  const [i] = await db.update(trainerInvoices).set(approve ? { status: "approved", approvedBy: actor.userId, approvedAt: new Date() } : { status: "rejected", note }).where(eq(trainerInvoices.id, id)).returning();
  if (!i) throw new UserError("Tagihan tidak ditemukan.");
  await audit(db, actor, approve ? "invoice.approve" : "invoice.reject", "trainer_invoices", id, { invoiceNo: i.invoiceNo });
}
/** Mencatat pembayaran yang sudah dilakukan lewat bank. Sistem tidak memindahkan uang. */
export async function recordPayment(db: Db, actor: Actor, id: string, paidOn: string, reference: string) {
  const [i] = await db.select().from(trainerInvoices).where(eq(trainerInvoices.id, id));
  if (!i || i.net === null) throw new UserError("Tagihan belum diverifikasi.");
  if (!/^\d{4}-\d\d-\d\d$/.test(paidOn) || reference.length < 3) throw new UserError("Isi tanggal dan nomor referensi transfer.");
  await db.insert(trainerPayments).values({ invoiceId: id, trainerId: i.trainerId, amount: i.net, paidOn, reference, recordedBy: actor.userId });
  await db.update(trainerInvoices).set({ status: "paid" }).where(eq(trainerInvoices.id, id));
  const [t] = await db.select({ name: trainerProfiles.fullName }).from(trainerProfiles).where(eq(trainerProfiles.id, i.trainerId));
  await notifyTrainer(db, i.trainerId, { template: "payment.recorded", key: `payment:${id}`, vars: { nama: t!.name, nomor: i.invoiceNo, tautan: `${env.appUrl()}/portal/honorarium` } });
  await audit(db, actor, "payment.record", "trainer_invoices", id, { invoiceNo: i.invoiceNo, reference });
}

/* ───── Perjanjian ───── */
type Contract = typeof trainerContracts.$inferSelect;
export const contractHash = (c: Contract) => sha256(canonical({ no: c.contractNo, kind: c.kind, title: c.title, body: c.body, startsOn: c.startsOn, endsOn: c.endsOn, payment: c.paymentTerms, cancellation: c.cancellationTerms, travel: c.travelTerms, file: c.fileId }));
export async function answerContract(db: Db, actor: Trainer, id: string, accept: boolean, evidence: Record<string, unknown>) {
  const [c] = await db.select().from(trainerContracts).where(and(eq(trainerContracts.id, id), eq(trainerContracts.trainerId, actor.trainerId)));
  if (!c || c.status !== "sent") throw new UserError("Perjanjian ini sudah dijawab atau tidak berlaku lagi.");
  await db.update(trainerContracts).set({ status: accept ? "accepted" : "declined", respondedAt: new Date(), evidence: { ...evidence, sha256: contractHash(c) } }).where(eq(trainerContracts.id, id));
  await audit(db, actor, accept ? "contract.accept" : "contract.decline", "trainer_contracts", id, { contractNo: c.contractNo, sha256: contractHash(c) });
}
export async function sendNda(db: Db, actor: Actor, trainerId: string, ndaVersion: string, body: string, validUntil: string | null) {
  if (body.length < 100 || !ndaVersion) throw new UserError("Isi versi dan naskah NDA yang sudah ditinjau Legal.");
  const [t] = await db.select({ name: trainerProfiles.fullName }).from(trainerProfiles).where(eq(trainerProfiles.id, trainerId));
  if (!t) throw new UserError("Trainer tidak ditemukan.");
  const [n] = await db.insert(trainerNda).values({ trainerId, ndaVersion, body, contentSha256: sha256(body), validUntil, createdBy: actor.userId }).returning();
  await notifyTrainer(db, trainerId, { template: "contract.sent", key: `nda:${n!.id}`, vars: { nama: t.name, nomor: `NDA ${ndaVersion}`, tautan: `${env.appUrl()}/portal/kontrak` } });
  await audit(db, actor, "nda.send", "trainer_nda", n!.id, { trainerId, ndaVersion });
}
export async function answerNda(db: Db, actor: Trainer, id: string, accept: boolean, evidence: Record<string, unknown>) {
  const [n] = await db.update(trainerNda).set({ status: accept ? "accepted" : "declined", respondedAt: new Date(), evidence }).where(and(eq(trainerNda.id, id), eq(trainerNda.trainerId, actor.trainerId), eq(trainerNda.status, "sent"))).returning();
  if (!n) throw new UserError("NDA ini sudah dijawab atau tidak berlaku lagi.");
  await audit(db, actor, accept ? "nda.accept" : "nda.decline", "trainer_nda", id, { sha256: n.contentSha256 });
}
