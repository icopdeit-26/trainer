"use server";

import { str } from "@/lib/action";
import * as assign from "@/lib/assignments";
import { applyToCv, cvInput, trainerInput } from "@/lib/ai/inputs";
import { reviewAi, runAi } from "@/lib/ai/gateway";
import type { UseCaseCode } from "@/lib/ai/use-cases";
import { asActor, requireTrainer } from "@/lib/auth";
import { go, trainer, trainerOpen, opt, rupiah, uid } from "@/lib/act";
import { recordConsent, withdrawConsent } from "@/lib/consent";
import { createCv, decideCv, discardCv, editCv, sendCv } from "@/lib/cv";
import { CV_KINDS, type CvKind, type CvLanguage } from "@/lib/cv-content";
import { UserError } from "@/lib/errors";
import { storeUpload } from "@/lib/files";
import { answerContract, answerNda, saveAdministrative, submitInvoice, type AdminData, ADMIN_FIELDS } from "@/lib/finance";
import { PERSONAL, PREFERENCES, refreshCompleteness, saveProfile, submitProfile } from "@/lib/onboarding";
import { openRequest } from "@/lib/privacy";
import { answerAvailability, answerCvConsent } from "@/lib/proposals";
import { archiveRecord, saveRecord } from "@/lib/records";
import { PURPOSES, type Purpose } from "@/lib/reference-data";
import { OWN_LISTS, RESOURCES } from "@/lib/resources";
import { trainerDocuments } from "@/db/schema";

export const savePersonal = trainer(async (db, a, f) => { const c = await saveProfile(db, a, PERSONAL, f, false); return `Tersimpan. Profil terisi ${c.percent}%.`; });
export const savePreferences = trainer(async (db, a, f) => { const c = await saveProfile(db, a, PREFERENCES, f, false); return `Tersimpan. Profil terisi ${c.percent}%.`; });
export async function autosave(step: string, f: FormData): Promise<{ percent: number } | null> {
  const a = await requireTrainer();
  try { return { percent: (await asActor(a, (db) => saveProfile(db, a, step === "preferensi" ? PREFERENCES : PERSONAL, f, true))).percent }; } catch { return null; }
}
export const saveItem = trainer(async (db, a, f) => {
  const key = str(f, "resource"), step = str(f, "step"), id = str(f, "id");
  if (![...OWN_LISTS, "conflicts", "assets"].includes(key as never)) throw new UserError("Bagian tidak dikenal.");
  await saveRecord(db, a, key, id ? uid(f) : null, f, { trainerId: a.trainerId });
  await refreshCompleteness(db, a.trainerId);
  return go(step);
});
export const removeItem = trainer(async (db, a, f) => { const key = str(f, "resource"); if (!RESOURCES[key]?.own && key !== "assets") throw new UserError("Bagian tidak dikenal."); await archiveRecord(db, a, key, uid(f)); await refreshCompleteness(db, a.trainerId); return "Dihapus dari profil."; });
export const submitForReview = trainer(async (db, a) => { await submitProfile(db, a); return "Profil dikirim. Tim RTI Institute akan memeriksanya."; });
export const uploadDocument = trainer(async (db, a, f) => {
  const file = f.get("file"), kind = str(f, "kind"), secret = ["identity", "tax", "bank"].includes(kind);
  if (!(file instanceof File) || !file.size) throw new UserError("Pilih berkas.");
  if (!["cv_legacy", "degree", "certificate", "evidence", "other"].includes(kind)) throw new UserError("Jenis dokumen tidak dikenal.");
  const fileId = await storeUpload(db, a, file, secret ? "confidential" : "professional", a.trainerId);
  await db.insert(trainerDocuments).values({ trainerId: a.trainerId, kind, title: opt(f, "title") ?? file.name.slice(0, 120), classification: secret ? "confidential" : "professional", fileId, createdBy: a.userId });
  return "Dokumen tersimpan.";
});
export const consent = trainer(async (db, a, f, evidence) => {
  const p = str(f, "purpose") as Purpose;
  if (!(p in PURPOSES) || !PURPOSES[p].optional || p === "proposal_cv") throw new UserError("Tujuan tidak dikenal.");
  await recordConsent(db, a, a.trainerId, p, str(f, "decision") === "granted" ? "granted" : "declined", evidence);
  return str(f, "decision") === "granted" ? "Persetujuan tercatat." : "Pilihan Anda tercatat. Tidak ada konsekuensi bagi Anda.";
});
export const withdraw = trainer(async (db, a, f) => { await withdrawConsent(db, a, uid(f), opt(f, "reason")); return "Persetujuan ditarik. Penggunaan baru dihentikan dan penggunaan sebelumnya akan ditinjau."; });
export const newCv = trainer(async (db, a, f) => { const kind = str(f, "kind") as CvKind; if (!CV_KINDS.includes(kind) || kind === "proposal") throw new UserError("Pilih jenis CV."); const r = await createCv(db, a, { trainerId: a.trainerId, kind, language: (["id", "en", "bilingual"].includes(str(f, "language")) ? str(f, "language") : "id") as CvLanguage }); return go(`/portal/cv/${r.id}`); });
export const editMyCv = trainer(async (db, a, f) => { await editCv(db, a, uid(f), { headline: str(f, "headline"), summary: str(f, "summary"), photo: f.get("photo") === "on", include: f.getAll("include").map(String), texts: Object.fromEntries([...f.entries()].filter(([k]) => k.startsWith("text:")).map(([k, v]) => [k.slice(5), String(v)])) }); return "Draf tersimpan."; });
export const lockMyCv = trainer(async (db, a, f) => { await sendCv(db, a, uid(f)); return "CV dikunci. Periksa sekali lagi, lalu setujui."; });
export const dropMyCv = trainer(async (db, a, f) => { await discardCv(db, a, uid(f)); return go("/portal/cv"); });
export const decideMyCv = trainer(async (db, a, f, e) => { const d = str(f, "decision"); if (!["approved", "revision_requested", "declined"].includes(d)) throw new UserError("Pilih keputusan."); await decideCv(db, a, uid(f), d as "approved", opt(f, "note"), e); return d === "approved" ? "CV disetujui dan dikunci." : "Keputusan Anda tercatat."; });
export const answerProposal = trainer(async (db, a, f) => { await answerAvailability(db, a, uid(f), str(f, "answer") === "ya", opt(f, "note")); return "Jawaban Anda tercatat."; });
export const answerConsent = trainer(async (db, a, f, e) => { const d = str(f, "decision"); if (!["approved", "revision", "declined"].includes(d)) throw new UserError("Pilih keputusan."); await answerCvConsent(db, a, uid(f), d as "approved", opt(f, "note"), e); return d === "approved" ? "Persetujuan tercatat. Anda dapat menariknya kapan saja dari halaman Persetujuan." : "Keputusan Anda tercatat."; });
export const addAvailability = trainer(async (db, a, f) => { await assign.setAvailability(db, a, str(f, "startsOn"), str(f, "endsOn") || str(f, "startsOn"), str(f, "status"), opt(f, "note")); return "Kalender diperbarui."; });
export const dropAvailability = trainer(async (db, a, f) => { await assign.removeAvailability(db, a, uid(f)); return "Jadwal dihapus."; });
export const answerWork = trainer(async (db, a, f, e) => { await assign.answerAssignment(db, a, uid(f), str(f, "answer") === "ya", opt(f, "note") ?? opt(f, "reason"), e); return "Jawaban Anda tercatat."; });
export const selfEvaluate = trainer(async (db, a, f) => { await assign.recordEvaluation(db, a, { assignmentId: uid(f, "assignmentId"), source: "self", scores: assign.cleanScores(Object.fromEntries(Object.keys(assign.INDICATORS).map((k) => [k, str(f, k)]))), sampleSize: 1, comment: opt(f, "comment") }); return "Evaluasi diri tersimpan."; });
export const respond = trainer(async (db, a, f) => { await assign.respondEvaluation(db, a, uid(f), str(f, "response"), f.get("dispute") === "on"); return "Tanggapan Anda tercatat."; });
export const answerAgreement = trainer(async (db, a, f, e) => { const yes = str(f, "answer") === "ya"; if (str(f, "kind") === "nda") await answerNda(db, a, uid(f), yes, e); else await answerContract(db, a, uid(f), yes, e); return yes ? "Persetujuan Anda tercatat." : "Penolakan Anda tercatat."; });
export const saveAdmin = trainer(async (db, a, f) => { await saveAdministrative(db, a, Object.fromEntries(Object.keys(ADMIN_FIELDS).map((k) => [k, str(f, k)]).filter(([, v]) => v)) as AdminData); return "Data tersimpan terenkripsi."; });
export const sendInvoice = trainer(async (db, a, f) => { const file = f.get("file"), fileId = file instanceof File && file.size ? await storeUpload(db, a, file, "invoice", a.trainerId) : null; await submitInvoice(db, a, { assignmentId: uid(f, "assignmentId"), gross: rupiah(f, "gross"), reimbursement: rupiah(f, "reimbursement"), trainerReference: opt(f, "trainerReference"), note: opt(f, "note"), fileId }); return "Tagihan dikirim ke Finance."; });
export const ask = trainer(async (db, a, f) => { const r = await openRequest(db, a, str(f, "kind"), opt(f, "description")); return `Permintaan ${r.caseNo} tercatat. Kami merespons paling lambat 3 x 24 jam.`; });
export const aiSummary = trainerOpen(async (a) => { const q = await asActor(a, (db) => trainerInput(db, "professional_summary", a.trainerId)); await runAi(a, q); return "Usulan ringkasan siap ditinjau di bawah."; });
export const aiCv = trainerOpen(async (a, f) => { const u = str(f, "useCase") as UseCaseCode; if (u !== "cv_polish" && u !== "cv_translate") throw new UserError("Pilihan tidak dikenal."); const id = uid(f); await runAi(a, await asActor(a, (db) => cvInput(db, u, id))); return "Usulan Claude siap ditinjau."; });
export const reviewMine = trainer(async (db, a, f) => {
  const accept = str(f, "decision") === "accept", j = await reviewAi(db, a, uid(f), accept, null);
  if (!accept) return "Usulan ditolak.";
  const out = j.output as Record<string, unknown>;
  if (j.subjectType === "trainer_cv_versions") await applyToCv(db, a, j.subjectId!, j.id, j.useCase, out);
  else if (j.useCase === "professional_summary") { const form = new FormData(); form.set("headline", String(out.headline)); form.set("summary", String(out.summary)); await saveProfile(db, a, PERSONAL.filter((x) => ["headline", "summary"].includes(x.name)), form, false); }
  return "Usulan diterapkan. Anda tetap dapat menyuntingnya.";
});

