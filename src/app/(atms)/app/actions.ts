"use server";
import { and, eq, isNull } from "drizzle-orm";
import { asSystem } from "@/db/client";
import * as s from "@/db/schema";
import { sendAccountEmail } from "@/lib/account";
import { go, opt, rupiah, staff, staffOpen, uid } from "@/lib/act";
import { str, type FormState } from "@/lib/action";
import * as work from "@/lib/assignments";
import { reviewAi, runAi } from "@/lib/ai/gateway";
import { aggregateInput, applyToCv, cvInput, legacyCvText, matchInput, trainerInput } from "@/lib/ai/inputs";
import { USE_CASES, type UseCaseCode } from "@/lib/ai/use-cases";
import { audit } from "@/lib/audit";
import { asActor, requirePerm } from "@/lib/auth";
import { createCv, discardCv, editCv, sendCv } from "@/lib/cv";
import { CV_KINDS, type CvKind, type CvLanguage } from "@/lib/cv-content";
import { UserError } from "@/lib/errors";
import * as money from "@/lib/finance";
import { createInvitation, duplicates, importInvitations, normalizePhone, revokeInvitation, sendInvitation } from "@/lib/invitations";
import { fromLocal } from "@/lib/labels";
import { runMatching } from "@/lib/matching";
import { reviewProfile, setRelationship, verifyItem, verifySkill } from "@/lib/onboarding";
import * as priv from "@/lib/privacy";
import * as prop from "@/lib/proposals";
import { ASSIGNABLE, roleProblem, type Permission, type RoleCode } from "@/lib/rbac";
import { runRecordAction } from "@/lib/record-actions";
import { archiveRecord, isId, saveRecord } from "@/lib/records";
import { RESOURCES } from "@/lib/resources";
import { SETTINGS, type SettingKey } from "@/lib/settings";

const lang = (v: string) => (v === "en" ? "en" : "id"), channel = (v: string) => (["email", "whatsapp", "both"].includes(v) ? v : "email");
/* Undangan */
export const invite = staffOpen("invitations.write", async (a, f) => {
  const input = { name: str(f, "name"), email: str(f, "email").toLowerCase() || null, phone: str(f, "phone") ? normalizePhone(str(f, "phone")) : null, competencyId: isId(str(f, "competencyId")) ? str(f, "competencyId") : null, language: lang(str(f, "language")), channel: channel(str(f, "channel")), note: opt(f, "note") };
  const same = await duplicates(input);
  if (same.length && f.get("force") !== "on") return { error: `Kemungkinan duplikat: ${same.join(", ")}. Periksa dulu, atau centang tetap lanjutkan.` };
  const row = await asActor(a, (db) => createInvitation(db, a, input));
  if (str(f, "mode") === "send") { await sendInvitation(a, row.id); return `${row.invitationNo} dibuat dan dikirim.`; }
  return `${row.invitationNo} disimpan sebagai draf.`;
});
export const inviteMany = staffOpen("invitations.write", async (a, f) => {
  const file = f.get("file"), raw = file instanceof File && file.size ? await file.text() : str(f, "rows");
  if (raw.length > 200_000) throw new UserError("Berkas terlalu besar.");
  const r = await asActor(a, (db) => importInvitations(db, a, raw, lang(str(f, "language")), channel(str(f, "channel"))));
  return r.problems.length ? { error: "Tidak ada baris yang disimpan. Perbaiki dulu:", detail: r.problems } : `${r.created} undangan dibuat sebagai draf (${r.batchNo}). Kirim dari daftar.`;
});
export const sendInvite = staffOpen("invitations.write", async (a, f) => { const ids = f.getAll("ids").map(String).filter(isId), list = ids.length ? ids : [uid(f)]; for (const id of list.slice(0, 50)) await sendInvitation(a, id); return `${list.length} undangan diantrekan.`; });
export const revokeInvite = staff("invitations.write", async (db, a, f) => { await revokeInvitation(db, a, uid(f)); return "Undangan dicabut. Tautannya tidak berlaku lagi."; });
/* Trainer */
export const review = staff("trainers.verify", async (db, a, f) => { const d = str(f, "decision"); if (!["under_review", "active", "revision_required", "rejected"].includes(d)) throw new UserError("Pilih keputusan."); await reviewProfile(db, a, uid(f), d as "active", opt(f, "note")); return "Keputusan tercatat dan trainer diberi tahu."; });
export const verify = staff("trainers.verify", async (db, a, f) => { await verifyItem(db, a, str(f, "entity"), uid(f), str(f, "decision") === "verified" ? "verified" : "rejected", opt(f, "note") ?? opt(f, "reason")); return "Tercatat."; });
export const assess = staff("trainers.verify", async (db, a, f) => { await verifySkill(db, a, uid(f), Number(str(f, "level")), str(f, "method"), str(f, "evidence")); return "Tingkat terverifikasi disimpan."; });
export const relationship = staff("trainers.write", async (db, a, f) => { await setRelationship(db, a, uid(f), str(f, "status") === "active" ? "active" : "inactive", str(f, "reason")); return "Status hubungan diperbarui."; });
/* CV */
export const newCv = staff("cv.write", async (db, a, f) => { const kind = str(f, "kind") as CvKind; if (!CV_KINDS.includes(kind)) throw new UserError("Pilih jenis CV."); const r = await createCv(db, a, { trainerId: uid(f, "trainerId"), kind, language: (["id", "en", "bilingual"].includes(str(f, "language")) ? str(f, "language") : "id") as CvLanguage, proposalId: isId(str(f, "proposalId")) ? str(f, "proposalId") : null }); return go(`/app/cv/${r.id}`); });
export const saveCv = staff("cv.write", async (db, a, f) => { await editCv(db, a, uid(f), { headline: str(f, "headline"), summary: str(f, "summary"), photo: f.get("photo") === "on", include: f.getAll("include").map(String), texts: Object.fromEntries([...f.entries()].filter(([k]) => k.startsWith("text:")).map(([k, v]) => [k.slice(5), String(v)])) }); return "Draf tersimpan."; });
export const submitCv = staff("cv.write", async (db, a, f) => { await sendCv(db, a, uid(f)); return "CV dikirim ke trainer untuk disetujui."; });
export const dropCv = staff("cv.write", async (db, a, f) => { await discardCv(db, a, uid(f)); return "Draf dibuang."; });
/* Data umum */
const writer = async (key: string) => { const def = RESOURCES[key]; if (!def || def.own) throw new UserError("Data tidak dikenal."); return requirePerm(def.write); };
export async function saveData(key: string, id: string | null, _: FormState, f: FormData): Promise<FormState> { await writer(key); return staff(RESOURCES[key]!.write, async (db, a) => { const saved = await saveRecord(db, a, key, id, f); return go(RESOURCES[key]!.detailPath ? `${RESOURCES[key]!.detailPath}/${saved}` : `/app/data/${key}/${saved}`); })(_, f); }
export async function archiveData(_: FormState, f: FormData): Promise<FormState> { const key = str(f, "resource"); await writer(key); return staff(RESOURCES[key]!.write, async (db, a) => { await archiveRecord(db, a, key, uid(f)); return go(`/app/data/${key}`); })(_, f); }
export async function dataAction(_: FormState, f: FormData): Promise<FormState> { const act = RESOURCES[str(f, "resource")]?.actions?.find((x) => x.code === str(f, "code")); return staff(act?.perm ?? "settings.write", async (db, a) => { await runRecordAction(db, a, str(f, "resource"), uid(f), str(f, "code"), opt(f, "reason")); return "Status diperbarui."; })(_, f); }
/* Kebutuhan klien dan matching */
export const addNeed = staff("requirements.write", async (db, a, f) => { const requirementId = uid(f), n = Number(str(f, "minLevel")); if (!(n >= 1 && n <= 5)) throw new UserError("Pilih tingkat minimal."); await db.insert(s.requirementCompetencies).values({ requirementId, competencyId: uid(f, "competencyId"), minLevel: n, mandatory: f.get("mandatory") === "on" }).onConflictDoUpdate({ target: [s.requirementCompetencies.requirementId, s.requirementCompetencies.competencyId], set: { minLevel: n, mandatory: f.get("mandatory") === "on" } }); await audit(db, a, "requirement.need", "client_requirements", requirementId); return "Kompetensi ditambahkan."; });
export const addCertNeed = staff("requirements.write", async (db, a, f) => { const name = str(f, "name"); if (name.length < 2) throw new UserError("Isi nama sertifikasi."); await db.insert(s.requirementCertifications).values({ requirementId: uid(f), name, mandatory: f.get("mandatory") === "on" }); await audit(db, a, "requirement.certification", "client_requirements", uid(f)); return "Sertifikasi ditambahkan."; });
export const dropNeed = staff("requirements.write", async (db, a, f) => { const t = str(f, "kind") === "cert" ? s.requirementCertifications : s.requirementCompetencies; await db.delete(t).where(eq(t.id, uid(f))); await audit(db, a, "requirement.remove", str(f, "kind"), uid(f)); return "Dihapus."; });
export const match = staffOpen("matching.run", async (a, f) => { const r = await runMatching(a, uid(f)); return `${r.total} trainer dinilai, ${r.eligible} memenuhi syarat wajib.${r.total > r.saved ? ` ${r.saved} teratas ditampilkan.` : ""}`; });
/* Proposal */
export const newProposal = staff("proposals.write", async (db, a, f) => { const id = await prop.createProposal(db, a, uid(f, "requirementId"), str(f, "title"), lang(str(f, "language"))); for (const x of f.getAll("trainer").map(String)) { const [trainerId, resultId] = x.split("|"); if (isId(trainerId!)) await prop.addCandidate(db, a, id, trainerId!, "lead", isId(resultId ?? "") ? resultId! : null); } return go(`/app/proposal/${id}`); });
export const saveProposal = staff("proposals.write", async (db, a, f) => { await prop.saveProposal(db, a, uid(f), { title: str(f, "title"), recipient: str(f, "recipient"), background: opt(f, "background"), approach: opt(f, "approach"), agenda: opt(f, "agenda"), investment: opt(f, "investment"), terms: opt(f, "terms"), validUntil: /^\d{4}-\d\d-\d\d$/.test(str(f, "validUntil")) ? str(f, "validUntil") : null }, Number(str(f, "version"))); return "Proposal tersimpan."; });
export const addCandidate = staff("proposals.write", async (db, a, f) => { await prop.addCandidate(db, a, uid(f), uid(f, "trainerId"), str(f, "role") === "co" ? "co" : "lead", null); return "Kandidat ditambahkan."; });
export const askAvailability = staff("proposals.write", async (db, a, f) => { await prop.requestAvailability(db, a, uid(f)); return "Permintaan konfirmasi dikirim."; });
export const askConsent = staff("proposals.write", async (db, a, f) => { await prop.requestCvConsent(db, a, uid(f), uid(f, "cvId")); return "Permintaan persetujuan dikirim."; });
export const replace = staff("proposals.write", async (db, a, f) => { await prop.replaceCandidate(db, a, uid(f), str(f, "reason")); return "Kandidat diganti. Jalankan kembali matching untuk mencari pengganti."; });
export const submitProposal = staff("proposals.write", async (db, a, f) => { await prop.submitProposal(db, a, uid(f)); return "Diajukan ke Management."; });
export const decideProposal = staff("proposals.approve", async (db, a, f) => { await prop.decideProposal(db, a, uid(f), str(f, "decision") === "approve", opt(f, "note") ?? opt(f, "reason")); return "Keputusan tercatat."; });
export const finalize = staffOpen("proposals.finalize", async (a, f) => { await prop.finalizeProposal(a, uid(f)); return "Dokumen final dibuat dan dikunci."; });
export const sent = staff("proposals.finalize", async (db, a, f) => { await prop.markSent(db, a, uid(f), str(f, "channel")); return "Pengiriman dan pengungkapan CV tercatat."; });
export const moveProposal = staff("proposals.write", async (db, a, f) => { const to = str(f, "to"); if (!["won", "lost", "cancelled", "draft"].includes(to)) throw new UserError("Status tidak dikenal."); await prop.moveProposal(db, a, uid(f), to as "won", opt(f, "reason")); return "Status proposal diperbarui."; });
/* Penugasan dan evaluasi */
export const assign = staff("assignments.write", async (db, a, f) => { const r = await work.requestAssignment(db, a, { trainerId: uid(f, "trainerId"), proposalId: isId(str(f, "proposalId")) ? str(f, "proposalId") : null, title: str(f, "title"), clientName: str(f, "clientName"), role: str(f, "role") || "trainer", startsOn: str(f, "startsOn"), endsOn: str(f, "endsOn") || str(f, "startsOn"), mode: str(f, "mode") || "offline", location: opt(f, "location"), instructions: opt(f, "instructions"), replacesId: isId(str(f, "replacesId")) ? str(f, "replacesId") : null }); return go(`/app/penugasan/${r.id}`); });
export const confirmWork = staff("assignments.write", async (db, a, f) => { await work.confirmAssignment(db, a, uid(f)); return "Penugasan terkonfirmasi dan kalender trainer terisi."; });
export const moveWork = staff("assignments.write", async (db, a, f) => { await work.reschedule(db, a, uid(f), str(f, "startsOn"), str(f, "endsOn") || str(f, "startsOn"), str(f, "reason")); return "Jadwal diubah. Trainer diminta menjawab kembali."; });
export const cancelWork = staff("assignments.write", async (db, a, f) => { await work.cancelAssignment(db, a, uid(f), str(f, "reason")); return "Penugasan dibatalkan."; });
export const finishWork = staff("assignments.write", async (db, a, f) => { await work.completeAssignment(db, a, uid(f)); return "Penugasan selesai. Trainer dapat mengajukan tagihan."; });
export const evaluate = staff("evaluations.write", async (db, a, f) => { const source = str(f, "source"); if (!["participant", "client", "program_manager"].includes(source)) throw new UserError("Pilih penilai."); await work.recordEvaluation(db, a, { assignmentId: uid(f), source, scores: work.cleanScores(Object.fromEntries(Object.keys(work.INDICATORS).map((k) => [k, str(f, k).replace(",", ".")]))), sampleSize: Math.max(1, Math.floor(Number(str(f, "sampleSize")) || 1)), comment: opt(f, "comment") }); return "Evaluasi tersimpan dan menunggu verifikasi."; });
export const decideEvaluation = staff("evaluations.verify", async (db, a, f) => { await work.decideEvaluation(db, a, uid(f), str(f, "decision") === "verified" ? "verified" : "rejected", opt(f, "note") ?? opt(f, "reason")); return "Keputusan tercatat."; });
/* Kontrak dan keuangan */
export const nda = staff("contracts.write", async (db, a, f) => { await money.sendNda(db, a, uid(f, "trainerId"), str(f, "ndaVersion"), str(f, "body"), /^\d{4}-\d\d-\d\d$/.test(str(f, "validUntil")) ? str(f, "validUntil") : null); return "NDA dikirim ke trainer."; });
export const verifyInvoice = staff("invoices.verify", async (db, a, f) => { await money.verifyInvoice(db, a, uid(f), rupiah(f, "tax"), str(f, "taxNote")); return "Tagihan diverifikasi."; });
export const decideInvoice = staff(["invoices.approve", "invoices.verify"], async (db, a, f) => { await money.decideInvoice(db, a, uid(f), str(f, "decision") === "approve", opt(f, "reason")); return "Keputusan tercatat."; });
export const pay = staff("payments.record", async (db, a, f) => { await money.recordPayment(db, a, uid(f), str(f, "paidOn"), str(f, "reference")); return "Pembayaran tercatat."; });
export const verifyAdmin = staff("admin_data.write", async (db, a, f) => { await money.verifyAdministrative(db, a, uid(f)); return "Data administratif diverifikasi."; });
/* Privasi */
export const caseStep = staff("privacy.write", async (db, a, f) => { const d = str(f, "status"); if (!["in_progress", "resolved", "rejected"].includes(d)) throw new UserError("Pilih status."); await priv.resolveRequest(db, a, uid(f), d as "resolved", opt(f, "resolution")); return "Kasus diperbarui dan trainer diberi tahu."; });
export const reviewWithdrawal = staff("privacy.write", async (db, a, f) => { const note = str(f, "reason"); await db.update(s.consentWithdrawals).set({ reviewStatus: "reviewed", reviewNote: note, reviewedBy: a.userId, reviewedAt: new Date() }).where(and(eq(s.consentWithdrawals.id, uid(f)), eq(s.consentWithdrawals.reviewStatus, "pending"))); await audit(db, a, "consent.withdrawal_review", "consent_withdrawals", uid(f), { note }); return "Tinjauan tercatat."; });
export const deletion = staff(["privacy.write", "privacy.approve"], async (db, a, f) => {
  const op = str(f, "op"), need = async (p: Permission) => { if (!a.perms.has(p)) throw new UserError("Anda tidak berwenang melakukan tindakan ini."); };
  if (op === "propose") { await need("privacy.write"); const [t] = await db.select({ id: s.trainerProfiles.id }).from(s.trainerProfiles).where(eq(s.trainerProfiles.trainerNo, str(f, "trainerNo").toUpperCase())); if (!t) throw new UserError("Nomor trainer tidak ditemukan."); await priv.proposeDeletion(db, a, t.id, str(f, "reason")); return "Usulan dicatat dan menunggu persetujuan orang kedua."; }
  if (op === "approve" || op === "reject") { await need("privacy.approve"); await priv.decideDeletion(db, a, uid(f), op === "approve"); return "Keputusan tercatat."; }
  if (op === "execute") { await priv.executeDeletion(db, a, uid(f)); return "Penghapusan dilaksanakan dan buktinya tersimpan."; }
  await need("privacy.write");
  if (op === "hold") { const [t] = await db.select({ id: s.trainerProfiles.id }).from(s.trainerProfiles).where(eq(s.trainerProfiles.trainerNo, str(f, "trainerNo").toUpperCase())); if (!t) throw new UserError("Nomor trainer tidak ditemukan."); await priv.placeHold(db, a, t.id, str(f, "reason")); return "Data ditahan dari penghapusan."; }
  await priv.releaseHold(db, a, uid(f)); return "Penahanan dilepas.";
});
export const newIncident = staff("incidents.write", async (db, a, f) => { const at = str(f, "detectedAt"); const r = await priv.openIncident(db, a, { title: str(f, "title"), severity: str(f, "severity") || "medium", description: str(f, "description"), personalData: f.get("personalData") === "on", detectedAt: /^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(at) ? fromLocal(at) : new Date() }); return go(`/app/insiden/${r.id}`); });
export const stepIncident = staff("incidents.write", async (db, a, f) => { await priv.advanceIncident(db, a, uid(f), str(f, "stage"), str(f, "note"), { dataAffected: opt(f, "dataAffected"), subjectsAffected: str(f, "subjectsAffected") ? Number(str(f, "subjectsAffected")) : null, impact: opt(f, "impact"), rootCause: opt(f, "rootCause"), correctiveAction: opt(f, "correctiveAction"), confirmed: f.get("confirmed") === "on", authorityNotified: f.get("authorityNotified") === "on", close: f.get("close") === "on" }); return "Insiden diperbarui."; });
export const notifyIncident = staff("incidents.write", async (db, a, f) => { await priv.notifySubjects(db, a, uid(f), str(f, "trainers").toUpperCase().split(/[\s,;]+/).filter(Boolean), str(f, "handling")); return "Pemberitahuan diantrekan."; });
/* Claude */
const PERSONAL: UseCaseCode[] = ["professional_summary", "competency_mapping", "evaluation_summary", "development_suggest"], CV: UseCaseCode[] = ["cv_polish", "cv_translate", "proposal_cv"], FREE: Partial<Record<UseCaseCode, string[]>> = { invitation_draft: ["konteks"], reminder_draft: ["konteks"], tor_syllabus: ["tema", "peserta", "durasi_jam", "tujuan"], competency_normalize: ["istilah"], catalog_idea: ["arah"], management_report: ["periode"], executive_summary: [] };
export const askClaude = staffOpen("ai.use", async (a, f) => {
  const u = str(f, "useCase") as UseCaseCode;
  if (!(u in USE_CASES)) throw new UserError("Pemakaian tidak dikenal.");
  if (u === "cv_extract") { const id = uid(f), r = await asActor(a, async (db) => { const [d] = await db.select().from(s.trainerDocuments).where(eq(s.trainerDocuments.id, id)); return { trainerId: d?.trainerId, text: await legacyCvText(db, id) }; }); await runAi(a, { useCase: u, trainerId: r.trainerId, subject: { type: "trainer_profiles", id: r.trainerId! }, fields: ["document.cv_legacy"], input: { cv: r.text } }); }
  else if (PERSONAL.includes(u)) await runAi(a, await asActor(a, (db) => trainerInput(db, u, uid(f))));
  else if (CV.includes(u)) await runAi(a, await asActor(a, (db) => cvInput(db, u as "cv_polish", uid(f))));
  else if (u === "match_rationale") await runAi(a, await asActor(a, (db) => matchInput(db, uid(f))));
  else if (u === "executive_summary") { const id = uid(f), x = await asActor(a, (db) => prop.loadProposal(db, id)); if (!x) throw new UserError("Proposal tidak ditemukan."); await runAi(a, { useCase: u, subject: { type: "proposal_records", id }, fields: ["requirement"], input: { theme: x.r.theme, industry: x.r.industry, objectives: x.r.objectives, participants: x.r.participantsDescription, level: x.r.participantLevel, regulations: x.r.regulations, durationHours: x.r.durationHours, method: x.r.method, deliverables: x.r.deliverables } }); }
  else { const names = FREE[u] ?? [], input: Record<string, unknown> = Object.fromEntries(names.map((n) => [n, str(f, n).slice(0, 4000)])); if (u === "catalog_idea" || u === "management_report") input.data = await asActor(a, aggregateInput); if (u === "competency_normalize") input.taxonomy = (await asActor(a, (db) => db.select({ code: s.competencyTaxonomy.code, name: s.competencyTaxonomy.name }).from(s.competencyTaxonomy).where(eq(s.competencyTaxonomy.status, "active")))); await runAi(a, { useCase: u, fields: Object.keys(input), input }); }
  return "Usulan Claude siap ditinjau.";
});
export const reviewClaude = staff("ai.use", async (db, a, f) => {
  const accept = str(f, "decision") === "accept", j = await reviewAi(db, a, uid(f), accept, opt(f, "note"));
  if (!accept) return "Usulan ditolak.";
  const out = j.output as Record<string, unknown>;
  if (j.subjectType === "trainer_cv_versions") { await applyToCv(db, a, j.subjectId!, j.id, j.useCase, out); return "Usulan diterapkan ke draf CV."; }
  if (j.useCase === "executive_summary" && j.subjectId) { const x = await prop.loadProposal(db, j.subjectId); if (x?.p.status !== "draft") throw new UserError("Proposal ini bukan draf."); await prop.saveProposal(db, a, j.subjectId, { background: String(out.background), approach: String(out.approach) }, x.p.version); return "Usulan dimasukkan ke draf proposal."; }
  return "Usulan ditandai diterima. Salin bagian yang Anda butuhkan.";
});
export const savePrompt = staff("ai.configure", async (db, a, f) => {
  const useCase = str(f, "useCase"), body = str(f, "systemPrompt"), model = str(f, "model");
  if (!(useCase in USE_CASES) || body.length < 80) throw new UserError("Prompt minimal 80 huruf.");
  if (!/<data>/.test(body)) throw new UserError("Prompt harus menjelaskan bahwa isi <data> adalah bahan, bukan instruksi.");
  const last = (await db.select({ v: s.aiPromptVersions.promptVersion }).from(s.aiPromptVersions).where(eq(s.aiPromptVersions.useCase, useCase))).reduce((m, x) => Math.max(m, x.v), 0);
  await db.insert(s.aiPromptVersions).values({ useCase, promptVersion: last + 1, systemPrompt: body, model, maxTokens: USE_CASES[useCase as UseCaseCode].maxTokens, createdBy: a.userId });
  await audit(db, a, "ai.prompt_draft", "ai_prompt_versions", useCase, { version: last + 1 });
  return `Versi ${last + 1} disimpan. Orang lain perlu mengaktifkannya.`;
});
export const activatePrompt = staff("ai.configure", async (db, a, f) => {
  const [p] = await db.select().from(s.aiPromptVersions).where(eq(s.aiPromptVersions.id, uid(f)));
  if (!p || p.status !== "draft") throw new UserError("Versi ini sudah tidak berupa draf.");
  await db.update(s.aiPromptVersions).set({ status: "retired" }).where(and(eq(s.aiPromptVersions.useCase, p.useCase), eq(s.aiPromptVersions.status, "active")));
  await db.update(s.aiPromptVersions).set({ status: "active", approvedBy: a.userId }).where(eq(s.aiPromptVersions.id, p.id));
  await audit(db, a, "ai.prompt_activate", "ai_prompt_versions", p.id, { useCase: p.useCase, version: p.promptVersion });
  return "Prompt aktif.";
});
/* Administrasi */
export const markManual = staff("notifications.write", async (db, a, f) => { await db.update(s.notificationLogs).set({ status: "sent", sentAt: new Date(), sentBy: a.userId, sealedBody: "" }).where(and(eq(s.notificationLogs.id, uid(f)), eq(s.notificationLogs.status, "manual"))); await audit(db, a, "notification.manual_sent", "notification_logs", uid(f)); return "Ditandai terkirim."; });
export const saveTemplate = staff("notifications.write", async (db, a, f) => {
  const [t] = await db.select().from(s.notificationTemplates).where(eq(s.notificationTemplates.id, uid(f)));
  if (!t) throw new UserError("Template tidak ditemukan.");
  const next = { subject: str(f, "subject"), body: str(f, "body"), whatsapp: str(f, "whatsapp"), active: f.get("active") === "on" };
  const vars = (x: string) => new Set([...x.matchAll(/\{\{(\w+)\}\}/g)].map((m) => m[1])), known = vars(`${t.subject}${t.body}${t.whatsapp}`), extra = [...vars(`${next.subject}${next.body}${next.whatsapp}`)].filter((v) => !known.has(v));
  if (!next.subject || next.body.length < 20 || !next.whatsapp) throw new UserError("Subjek, isi, dan pesan WhatsApp wajib diisi.");
  if (extra.length) throw new UserError(`Penanda tidak dikenal: ${extra.join(", ")}.`);
  await db.update(s.notificationTemplates).set({ ...next, updatedAt: new Date(), updatedBy: a.userId }).where(eq(s.notificationTemplates.id, t.id));
  await audit(db, a, "template.update", "notification_templates", t.id, { code: t.code, language: t.language });
  return "Template tersimpan.";
});
export const toggleIntegration = staff("integrations.write", async (db, a, f) => { const code = str(f, "code"), on = str(f, "enabled") === "on"; if (on && !process.env.INTEGRATION_API_SECRET) throw new UserError("INTEGRATION_API_SECRET belum terpasang di server."); await db.update(s.integrationConfigs).set({ enabled: on, updatedAt: new Date(), updatedBy: a.userId }).where(eq(s.integrationConfigs.code, code)); await audit(db, a, on ? "integration.enable" : "integration.disable", "integration_configs", code, { reason: opt(f, "reason") }); return on ? "Integrasi dinyalakan." : "Integrasi dimatikan."; });
export const saveSettings = staff(["settings.write", "ai.configure"], async (db, a, f) => {
  const values = Object.entries(SETTINGS).filter(([k]) => f.has(k)).map(([k, d]) => [k, str(f, k), d] as const);
  for (const [k, v, d] of values) { const bad = "check" in d && d.check ? d.check(v) : null; if (bad) throw new UserError(`${d.label}: ${bad}`); if (!a.perms.has("settings.write") && !k.startsWith("ai.")) throw new UserError("Anda hanya dapat mengubah pengaturan AI."); }
  const weights = values.filter(([k]) => k.startsWith("match."));
  if (weights.length && Math.round(weights.reduce((n, [, v]) => n + Number(v), 0)) !== 100) throw new UserError("Jumlah bobot matching harus 100.");
  for (const [key, value] of values) await db.insert(s.systemSettings).values({ key, value, updatedBy: a.userId }).onConflictDoUpdate({ target: s.systemSettings.key, set: { value, updatedAt: new Date(), updatedBy: a.userId } });
  await audit(db, a, "settings.update", "system_settings", null, Object.fromEntries(values.map(([k, v]) => [k as SettingKey, v])));
  return "Pengaturan tersimpan.";
});
const pickRoles = (f: FormData) => { const codes = f.getAll("roles").map(String).filter((c): c is RoleCode => (ASSIGNABLE as string[]).includes(c)), bad = roleProblem(codes); if (bad) throw new UserError(bad); return codes; };
export const newUser = staffOpen("users.write", async (a, f) => {
  const email = str(f, "email").toLowerCase(), name = str(f, "name"), codes = pickRoles(f);
  if (name.length < 3 || !/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(email)) throw new UserError("Isi nama dan email yang valid.");
  await asSystem(async (db) => { const [u] = await db.insert(s.users).values({ email, name, status: "invited" }).returning(); await db.insert(s.userRoles).values(codes.map((roleCode) => ({ userId: u!.id, roleCode, grantedBy: a.userId }))); await sendAccountEmail(db, u!, "set_password"); await audit(db, a, "user.create", "users", u!.id, { roles: codes }); }, a.userId);
  return go("/app/pengguna");
});
export const editUser = staffOpen("users.write", async (a, f) => {
  const id = uid(f), op = str(f, "op");
  if (id === a.userId) throw new UserError("Akun Anda sendiri harus diubah oleh administrator lain.");
  return asSystem(async (db) => {
    const [u] = await db.select().from(s.users).where(and(eq(s.users.id, id), isNull(s.users.deletedAt)));
    if (!u) throw new UserError("Akun tidak ditemukan.");
    const cut = () => db.update(s.sessions).set({ revokedAt: new Date() }).where(and(eq(s.sessions.userId, id), isNull(s.sessions.revokedAt)));
    if (op === "roles") { if (u.trainerId) throw new UserError("Peran akun trainer tidak dapat diubah."); const codes = pickRoles(f); await db.delete(s.userRoles).where(eq(s.userRoles.userId, id)); await db.insert(s.userRoles).values(codes.map((roleCode) => ({ userId: id, roleCode, grantedBy: a.userId }))); await cut(); await audit(db, a, "user.roles", "users", id, { roles: codes }); return "Peran diperbarui. Pengguna perlu masuk kembali."; }
    if (op === "disable" || op === "enable") { await db.update(s.users).set({ status: op === "disable" ? "disabled" : "active" }).where(eq(s.users.id, id)); if (op === "disable") await cut(); await audit(db, a, `user.${op}`, "users", id, { reason: opt(f, "reason") }); return op === "disable" ? "Akun dinonaktifkan." : "Akun diaktifkan."; }
    if (op === "reset_mfa") { await db.update(s.users).set({ totpSecret: null, mfaEnabledAt: null, totpLastStep: null }).where(eq(s.users.id, id)); await db.delete(s.recoveryCodes).where(eq(s.recoveryCodes.userId, id)); await cut(); await audit(db, a, "user.reset_mfa", "users", id, { reason: opt(f, "reason") }); return "Verifikasi dua langkah diatur ulang."; }
    if (op === "invite") { await sendAccountEmail(db, u, "set_password"); return "Tautan pembuatan kata sandi dikirim ulang."; }
    await db.update(s.users).set({ accessReviewedAt: new Date(), accessReviewedBy: a.userId }).where(eq(s.users.id, id)); await audit(db, a, "user.access_review", "users", id); return "Tinjauan akses tercatat.";
  }, a.userId);
});

