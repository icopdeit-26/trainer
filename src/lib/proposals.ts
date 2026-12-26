import "server-only";
import { and, asc, desc, eq, inArray, notInArray, sql } from "drizzle-orm";
import { asSystem, type Db } from "@/db/client";
import { clientRequirements, dataDisclosures, proposalCvApprovals, proposalRecords, proposalTrainerCandidates, trainerCvVersions, trainerProfiles } from "@/db/schema";
import { audit } from "./audit";
import type { Actor } from "./access";
import { recordConsent, withdrawConsent } from "./consent";
import { contentOf, createCv, decideCv, loadCv, metaOf, renderCv } from "./cv";
import { drawCv, INK, logo, NAVY, newDocument, ORANGE, put, SLATE, LINE } from "./cv-pdf";
import { buildDocx, cvBody, logoPicture, p, pageBreak, paragraphs } from "./docx";
import { env } from "./env";
import { UserError } from "./errors";
import { putFile } from "./files";
import { fmtDate, fmtRange } from "./labels";
import { notifyTrainer } from "./notify";
import { nextNumber } from "./numbering";
import { getSetting } from "./settings";

type Trainer = Actor & { trainerId: string };
export type Proposal = typeof proposalRecords.$inferSelect;
export const SHARED_INFO = "Nama, gelar, headline, ringkasan, kompetensi, pendidikan, sertifikasi, pengalaman, dan foto bila Anda menyetujuinya. Tanpa kontak pribadi, identitas, pajak, rekening, dan honorarium.";
const LOCKED = ["finalized", "sent", "won", "lost", "cancelled"];

export async function loadProposal(db: Db, id: string) {
  const [row] = await db.select({ p: proposalRecords, r: clientRequirements }).from(proposalRecords).innerJoin(clientRequirements, eq(clientRequirements.id, proposalRecords.requirementId)).where(eq(proposalRecords.id, id));
  return row ?? null;
}
export async function problems(db: Db, id: string): Promise<string[]> {
  const { rows } = await db.execute<{ x: string[] }>(sql`select proposal_problems(${id}::uuid) x`);
  return rows[0]!.x ?? [];
}
export async function candidates(db: Db, proposalId: string) {
  const rows = await db.select({ c: proposalTrainerCandidates, name: trainerProfiles.fullName, pro: trainerProfiles.professionalName, trainerNo: trainerProfiles.trainerNo }).from(proposalTrainerCandidates).innerJoin(trainerProfiles, eq(trainerProfiles.id, proposalTrainerCandidates.trainerId)).where(eq(proposalTrainerCandidates.proposalId, proposalId)).orderBy(asc(proposalTrainerCandidates.createdAt));
  const approvals = await db.select({ a: proposalCvApprovals, cvNo: trainerCvVersions.cvNo, cvStatus: trainerCvVersions.status }).from(proposalCvApprovals).innerJoin(trainerCvVersions, eq(trainerCvVersions.id, proposalCvApprovals.cvVersionId)).where(eq(proposalCvApprovals.proposalId, proposalId)).orderBy(desc(proposalCvApprovals.createdAt));
  const cvs = await db.select().from(trainerCvVersions).where(and(eq(trainerCvVersions.proposalId, proposalId), notInArray(trainerCvVersions.status, ["discarded", "superseded"]))).orderBy(desc(trainerCvVersions.revision));
  return rows.map((r) => ({ ...r.c, name: r.pro || r.name, trainerNo: r.trainerNo, approval: approvals.find((a) => a.a.candidateId === r.c.id) ?? null, cv: cvs.find((v) => v.trainerId === r.c.trainerId) ?? null }));
}
export async function createProposal(db: Db, actor: Actor, requirementId: string, title: string, language: string) {
  const [r] = await db.select().from(clientRequirements).where(eq(clientRequirements.id, requirementId));
  if (!r) throw new UserError("Kebutuhan klien tidak ditemukan.");
  if (title.length < 5) throw new UserError("Judul proposal minimal 5 huruf.");
  const [row] = await db.insert(proposalRecords).values({ proposalNo: await nextNumber(db, "proposal"), requirementId, title, recipient: r.clientName, language, createdBy: actor.userId }).returning();
  await audit(db, actor, "proposal.create", "proposal_records", row!.id, { proposalNo: row!.proposalNo });
  return row!.id;
}
export async function saveProposal(db: Db, actor: Actor, id: string, v: Partial<Pick<Proposal, "title" | "recipient" | "background" | "approach" | "agenda" | "investment" | "terms" | "validUntil">>, version: number) {
  const done = await db.update(proposalRecords).set({ ...v, updatedAt: new Date(), version: sql`${proposalRecords.version} + 1` }).where(and(eq(proposalRecords.id, id), eq(proposalRecords.version, version), eq(proposalRecords.status, "draft"))).returning({ id: proposalRecords.id });
  if (!done.length) throw new UserError("Proposal bukan draf atau baru saja diubah orang lain. Muat ulang halaman.");
  await audit(db, actor, "proposal.update", "proposal_records", id, { fields: Object.keys(v) });
}
const open = async (db: Db, id: string) => { const x = await loadProposal(db, id); if (!x || LOCKED.includes(x.p.status)) throw new UserError("Proposal ini sudah final atau ditutup."); return x; };
export async function addCandidate(db: Db, actor: Actor, proposalId: string, trainerId: string, role: string, resultId: string | null) {
  await open(db, proposalId);
  const [t] = await db.select({ status: trainerProfiles.status }).from(trainerProfiles).where(eq(trainerProfiles.id, trainerId));
  if (t?.status !== "active") throw new UserError("Hanya trainer aktif yang dapat dipilih.");
  const [c] = await db.insert(proposalTrainerCandidates).values({ proposalId, trainerId, role, resultId, createdBy: actor.userId }).returning();
  await audit(db, actor, "proposal.candidate_add", "proposal_records", proposalId, { trainerId, role });
  return c!.id;
}
export async function requestAvailability(db: Db, actor: Actor, candidateId: string) {
  const [c] = await db.select().from(proposalTrainerCandidates).where(eq(proposalTrainerCandidates.id, candidateId));
  if (!c || c.status !== "selected") throw new UserError("Permintaan sudah dikirim.");
  const { r } = await open(db, c.proposalId);
  await db.update(proposalTrainerCandidates).set({ status: "availability_requested", requestedAt: new Date() }).where(eq(proposalTrainerCandidates.id, candidateId));
  const [t] = await db.select({ name: trainerProfiles.fullName }).from(trainerProfiles).where(eq(trainerProfiles.id, c.trainerId));
  await notifyTrainer(db, c.trainerId, { template: "proposal.availability", key: `availability:${candidateId}`, vars: { nama: t!.name, jadwal: r.startsOn ? fmtRange(r.startsOn, r.endsOn) : "yang akan ditentukan", tautan: `${env.appUrl()}/portal/proposal` } });
  await audit(db, actor, "proposal.availability_request", "proposal_records", c.proposalId, { trainerId: c.trainerId });
}
export async function answerAvailability(db: Db, actor: Trainer, candidateId: string, yes: boolean, note: string | null) {
  const done = await db.update(proposalTrainerCandidates).set({ status: yes ? "confirmed" : "declined", respondedAt: new Date(), note }).where(and(eq(proposalTrainerCandidates.id, candidateId), eq(proposalTrainerCandidates.trainerId, actor.trainerId), inArray(proposalTrainerCandidates.status, yes ? ["availability_requested"] : ["availability_requested", "confirmed"]))).returning();
  if (!done.length) throw new UserError("Permintaan ini sudah dijawab atau tidak berlaku lagi.");
  await audit(db, actor, yes ? "proposal.availability_confirm" : "proposal.availability_decline", "proposal_records", done[0]!.proposalId, { candidateId });
}
/** Penggantian menutup kandidat lama; kandidat baru mengulang matching, ketersediaan, dan persetujuan dari awal. */
export async function replaceCandidate(db: Db, actor: Actor, candidateId: string, reason: string) {
  const [c] = await db.select().from(proposalTrainerCandidates).where(eq(proposalTrainerCandidates.id, candidateId));
  if (!c) throw new UserError("Kandidat tidak ditemukan.");
  await open(db, c.proposalId);
  await db.update(proposalTrainerCandidates).set({ status: "replaced", replacedReason: reason }).where(eq(proposalTrainerCandidates.id, candidateId));
  await audit(db, actor, "proposal.candidate_replace", "proposal_records", c.proposalId, { trainerId: c.trainerId, reason });
}
export async function requestCvConsent(db: Db, actor: Actor, candidateId: string, cvVersionId: string) {
  const [c] = await db.select().from(proposalTrainerCandidates).where(eq(proposalTrainerCandidates.id, candidateId));
  if (!c || ["declined", "replaced"].includes(c.status)) throw new UserError("Kandidat ini tidak lagi aktif.");
  const { p: prop } = await open(db, c.proposalId), cv = await loadCv(db, cvVersionId);
  if (!cv || cv.trainerId !== c.trainerId || (cv.proposalId && cv.proposalId !== prop.id)) throw new UserError("CV ini bukan milik kandidat.");
  if (!["awaiting_trainer", "approved"].includes(cv.status)) throw new UserError("Kirim CV ke trainer lebih dulu.");
  const [pending] = await db.select({ id: proposalCvApprovals.id }).from(proposalCvApprovals).where(and(eq(proposalCvApprovals.candidateId, candidateId), eq(proposalCvApprovals.status, "requested")));
  if (pending) throw new UserError("Permintaan persetujuan sebelumnya masih menunggu jawaban trainer.");
  const days = Number(await getSetting(db, "cv.proposal_consent_days")), [t] = await db.select({ name: trainerProfiles.fullName }).from(trainerProfiles).where(eq(trainerProfiles.id, c.trainerId));
  const [a] = await db.insert(proposalCvApprovals).values({ proposalId: prop.id, candidateId, trainerId: c.trainerId, cvVersionId, recipient: prop.recipient, purpose: `Lampiran CV pada proposal ${prop.proposalNo}: ${prop.title}`, sharedInfo: SHARED_INFO, expiresAt: new Date(Date.now() + days * 86_400_000), requestedBy: actor.userId }).returning();
  await notifyTrainer(db, c.trainerId, { template: "proposal.consent", key: `cv-consent:${a!.id}`, vars: { nama: t!.name, tautan: `${env.appUrl()}/portal/persetujuan/${a!.id}` } });
  await audit(db, actor, "proposal.consent_request", "proposal_records", prop.id, { trainerId: c.trainerId, cvNo: cv.cvNo });
}
/** Trainer memutuskan dua hal pada satu layar: isi CV dan pembagiannya. Keduanya dicatat sebagai bukti terpisah. */
export async function answerCvConsent(db: Db, actor: Trainer, approvalId: string, decision: "approved" | "revision" | "declined", note: string | null, evidence: Record<string, unknown>) {
  const [a] = await db.select().from(proposalCvApprovals).where(and(eq(proposalCvApprovals.id, approvalId), eq(proposalCvApprovals.trainerId, actor.trainerId)));
  if (!a || a.status !== "requested") throw new UserError("Permintaan ini sudah dijawab atau tidak berlaku lagi.");
  if (a.expiresAt < new Date()) throw new UserError("Permintaan ini sudah kedaluwarsa.");
  if (decision !== "approved" && !note) throw new UserError("Tuliskan alasan atau bagian yang perlu diubah.");
  const cv = (await loadCv(db, a.cvVersionId))!;
  if (cv.status === "awaiting_trainer") await decideCv(db, actor, cv.id, decision === "revision" ? "revision_requested" : decision, note, evidence);
  const [r] = (await db.execute<{ proposal_no: string }>(sql`select proposal_no from my_proposals() where proposal_id = ${a.proposalId}::uuid limit 1`)).rows;
  const consent = await recordConsent(db, actor, actor.trainerId, "proposal_cv", decision === "approved" ? "granted" : "declined", { ...evidence, cvSha256: cv.contentSha256, proposalNo: r?.proposal_no ?? null }, { proposalId: a.proposalId, cvVersionId: cv.id, documentVersion: cv.cvNo, recipient: a.recipient, expiresAt: a.expiresAt });
  await db.update(proposalCvApprovals).set({ status: decision, consentId: decision === "approved" ? consent.id : null, decidedAt: new Date(), note }).where(eq(proposalCvApprovals.id, approvalId));
  return consent;
}
export { withdrawConsent };
export async function submitProposal(db: Db, actor: Actor, id: string) {
  const x = await open(db, id);
  if (!x.p.background || !x.p.approach) throw new UserError("Isi latar belakang dan pendekatan sebelum mengajukan.");
  await db.update(proposalRecords).set({ status: "management_review", submittedBy: actor.userId, submittedAt: new Date(), approvalNote: null }).where(eq(proposalRecords.id, id));
  await audit(db, actor, "proposal.submit", "proposal_records", id);
}
export async function decideProposal(db: Db, actor: Actor, id: string, approve: boolean, note: string | null) {
  if (!approve && !note) throw new UserError("Tuliskan alasan pengembalian.");
  await db.update(proposalRecords).set(approve ? { status: "approved", approvedBy: actor.userId, approvedAt: new Date(), approvalNote: note } : { status: "draft", approvedBy: null, approvedAt: null, approvalNote: note }).where(eq(proposalRecords.id, id));
  await audit(db, actor, approve ? "proposal.approve" : "proposal.return", "proposal_records", id, { note });
}
type Attached = Awaited<ReturnType<typeof renderCv>> & { cvId: string; trainerId: string; consentId: string };
async function attachments(db: Db, id: string): Promise<Attached[]> {
  const list = (await candidates(db, id)).filter((c) => !["declined", "replaced"].includes(c.status)), out: Attached[] = [];
  for (const c of list) { const cv = await loadCv(db, c.approval!.a.cvVersionId); out.push({ ...(await renderCv(db, cv!)), cvId: cv!.id, trainerId: c.trainerId, consentId: c.approval!.a.consentId! }); }
  return out;
}
const WORDS = { id: { proposal: "Proposal", to: "Kepada", background: "Latar belakang", approach: "Pendekatan", agenda: "Agenda dan materi", schedule: "Jadwal dan pelaksanaan", team: "Trainer yang diajukan", investment: "Investasi", terms: "Ketentuan", valid: "Berlaku sampai", cv: "Profil trainer terlampir pada halaman berikutnya.", none: "Belum dilampirkan. Profil trainer muncul setelah semua persetujuan CV lengkap." }, en: { proposal: "Proposal", to: "Prepared for", background: "Background", approach: "Approach", agenda: "Agenda and content", schedule: "Schedule and delivery", team: "Proposed trainers", investment: "Investment", terms: "Terms", valid: "Valid until", cv: "Trainer profiles are attached on the following pages.", none: "Not attached yet. Trainer profiles appear once every CV approval is complete." } };
function outline(x: NonNullable<Awaited<ReturnType<typeof loadProposal>>>, team: Attached[]) {
  const en = x.p.language === "en", w = en ? WORDS.en : WORDS.id, loc = en ? "en-GB" : "id-ID";
  const schedule = [x.r.startsOn ? fmtRange(x.r.startsOn, x.r.endsOn, loc) : null, x.r.location, x.r.durationHours ? `${x.r.durationHours} ${en ? "hours" : "jam"}` : null, x.r.participantsDescription].filter(Boolean).join("\n");
  return { w, loc, parts: ([[w.background, x.p.background], [w.approach, x.p.approach], [w.agenda, x.p.agenda], [w.schedule, schedule], [w.team, [...team.map((t) => `- ${[t.c.name, t.c.titles].filter(Boolean).join(", ")}: ${t.c.headline}`), team.length ? w.cv : w.none].join("\n")], [w.investment, x.p.investment], [w.terms, x.p.terms]] as [string, string | null][]).filter((s): s is [string, string] => Boolean(s[1])) };
}
export async function proposalPdf(x: NonNullable<Awaited<ReturnType<typeof loadProposal>>>, team: Attached[], draft: boolean) {
  const { doc, done } = newDocument(`${x.p.proposalNo} ${x.p.title}`), { w, loc, parts } = outline(x, team), L = 64, W = 595.28 - 128, B = 770;
  doc.addPage({ size: "A4", margin: 0 });
  doc.save().moveTo(0, 0).lineTo(595.28, 0).lineTo(595.28, 330).bezierCurveTo(430, 430, 190, 300, 0, 420).closePath().fill(NAVY).restore();
  doc.save().circle(L + 52, 116, 78).fill("#ffffff").restore(); logo(doc, L - 3, 78, 74);
  doc.font("bold").fontSize(11).fillColor(ORANGE); put(doc, `${w.proposal} ${x.p.proposalNo}`, L, 470, { width: W });
  doc.font("serif").fontSize(x.p.title.length > 70 ? 25 : 31).fillColor(INK); let y = put(doc, x.p.title, L, 492, { width: W, lineGap: 1 });
  doc.font("sans").fontSize(10).fillColor(SLATE); y = put(doc, w.to, L, y + 22, { width: W }); doc.font("bold").fontSize(14).fillColor(INK); y = put(doc, x.p.recipient, L, y + 2, { width: W });
  doc.font("sans").fontSize(10).fillColor(SLATE); y = put(doc, fmtDate(new Date(), loc) + (x.p.validUntil ? ` · ${w.valid} ${fmtDate(x.p.validUntil, loc)}` : ""), L, y + 10, { width: W });
  doc.font("sans").fontSize(9).fillColor(SLATE); put(doc, "PT Riset Teknologi Indonesia · RTI Institute · rtiinstitute.id", L, 790, { width: W });
  const page = () => { doc.addPage({ size: "A4", margin: 0 }); logo(doc, L - 6, 30, 38); doc.font("sans").fontSize(8.5).fillColor(SLATE); put(doc, x.p.proposalNo, L + W - 160, 46, { width: 160, align: "right" }); y = 96; };
  page();
  for (const [title, body] of parts) {
    if (y > B - 90) page();
    doc.font("serif").fontSize(17).fillColor(NAVY); y = put(doc, title, L, y, { width: W }) + 6;
    for (const raw of body.split(/\n+/).filter((t) => t.trim())) {
      const bullet = /^[-•]\s/.test(raw), text = raw.replace(/^[-•]\s*/, ""), left = bullet ? 14 : 0;
      doc.font("sans").fontSize(10.4); const h = doc.heightOfString(text, { width: W - left, lineGap: 3.4 });
      if (y + Math.min(h, 200) > B) page();
      if (bullet) doc.circle(L + 4, y + 7.5, 2).fill(ORANGE);
      doc.font("sans").fontSize(10.4).fillColor(INK); y = put(doc, text, L + left, y, { width: W - left, lineGap: 3.4 }) + 6;
    }
    y += 12;
  }
  const n = doc.bufferedPageRange().count;
  for (let i = 1; i < n; i++) { doc.switchToPage(i); doc.moveTo(L, 800).lineTo(L + W, 800).lineWidth(0.6).stroke(LINE); doc.font("sans").fontSize(7.6).fillColor(SLATE); put(doc, `${x.p.recipient} · ${i + 1}`, L, 807, { width: W, lineBreak: false }); if (draft) { doc.save(); doc.rotate(-32, { origin: [297, 420] }).fillOpacity(0.07).font("bold").fontSize(104).fillColor("#a4262c"); put(doc, "DRAF", 0, 350, { width: 595, align: "center" }); doc.restore(); } }
  doc.switchToPage(n - 1);
  for (const t of team) drawCv(doc, t.c, { ...t.m, draft }, t.photo);
  doc.end();
  return done;
}
export function proposalDocx(x: NonNullable<Awaited<ReturnType<typeof loadProposal>>>, team: Attached[]) {
  const { w, loc, parts } = outline(x, team);
  return buildDocx([logoPicture(), p(`${w.proposal} ${x.p.proposalNo}`, "Meta"), p(x.p.title, "Title"), p([{ t: `${w.to}: `, color: "56637A" }, { t: x.p.recipient, b: true }]), p(fmtDate(new Date(), loc), "Meta"), ...parts.map(([t, b]) => p(t, "Heading1") + paragraphs(b)), ...team.map((t) => pageBreak + cvBody(t.c, t.m))].join(""), `${x.p.proposalNo} · ${x.p.recipient}`, x.p.title);
}
export async function draftDocument(db: Db, id: string) {
  const x = await loadProposal(db, id);
  if (!x) return null;
  const blocked = await problems(db, id);
  // Pratinjau tanpa CV bila satu saja persetujuan belum lengkap.
  return { x, pdf: await proposalPdf(x, blocked.length ? [] : await attachments(db, id), true) };
}
/** Dokumen final memakai isi CV yang terkunci. Gerbang persetujuan diperiksa di sini dan sekali lagi oleh pemicu database. */
export async function finalizeProposal(actor: Actor, id: string) {
  return asSystem(async (db) => {
    const x = await loadProposal(db, id);
    if (!x || x.p.status !== "approved") throw new UserError("Proposal harus disetujui manajemen sebelum difinalkan.");
    const blocked = await problems(db, id);
    if (blocked.length) throw new UserError(`Proposal belum dapat difinalkan. ${blocked.join(" ")}`);
    const team = await attachments(db, id), base = { classification: "proposal" as const, createdBy: actor.userId };
    const pdf = await putFile(db, { ...base, name: `${x.p.proposalNo}.pdf`, mime: "application/pdf", content: await proposalPdf(x, team, false) });
    const docx = await putFile(db, { ...base, name: `${x.p.proposalNo}.docx`, mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", content: proposalDocx(x, team) });
    await db.update(proposalRecords).set({ status: "finalized", finalizedBy: actor.userId, finalizedAt: new Date(), pdfFileId: pdf.id, docxFileId: docx.id }).where(eq(proposalRecords.id, id));
    await audit(db, actor, "proposal.finalize", "proposal_records", id, { sha256: pdf.sha256, cvs: team.map((t) => t.m.cvNo) });
  }, actor.userId);
}
/** Sistem tidak mengirim proposal ke klien. Petugas mengirimnya lewat jalur resmi, lalu pengungkapan CV dicatat per trainer. */
export async function markSent(db: Db, actor: Actor, id: string, channel: string) {
  if (!channel) throw new UserError("Isi jalur pengiriman, misalnya email resmi atau portal pengadaan.");
  const x = await loadProposal(db, id);
  if (!x || x.p.status !== "finalized") throw new UserError("Proposal belum final.");
  await db.update(proposalRecords).set({ status: "sent", sentBy: actor.userId, sentAt: new Date(), sentChannel: channel }).where(eq(proposalRecords.id, id));
  for (const c of (await candidates(db, id)).filter((c) => !["declined", "replaced"].includes(c.status))) await db.insert(dataDisclosures).values({ trainerId: c.trainerId, proposalId: id, cvVersionId: c.approval!.a.cvVersionId, consentId: c.approval!.a.consentId, recipient: x.p.recipient, purpose: c.approval!.a.purpose, channel, disclosedBy: actor.userId });
  await audit(db, actor, "proposal.sent", "proposal_records", id, { channel, recipient: x.p.recipient });
}
export async function moveProposal(db: Db, actor: Actor, id: string, to: "won" | "lost" | "cancelled" | "draft", note: string | null) {
  await db.update(proposalRecords).set({ status: to, ...(to === "draft" ? { approvedBy: null, approvedAt: null, finalizedBy: null, finalizedAt: null, approvalNote: note } : {}) }).where(eq(proposalRecords.id, id));
  await audit(db, actor, `proposal.${to}`, "proposal_records", id, { note });
}
export type MyProposal = { candidate_id: string; proposal_id: string; proposal_no: string; title: string; recipient: string; theme: string; starts_on: string | null; ends_on: string | null; method: string; location: string | null; role: string; status: string; proposal_status: string; note: string | null; created_at: string };
export const myProposals = async (db: Db) => (await db.execute<MyProposal>(sql`select * from my_proposals()`)).rows;
export { createCv, contentOf, metaOf };
