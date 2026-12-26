import "server-only";
import { tidy } from "./tidy";
import { and, desc, eq, inArray, isNull, ne } from "drizzle-orm";
import type { Db } from "@/db/client";
import { clientRequirements, competencyTaxonomy, proposalRecords, trainerCertifications, trainerCompetencies, trainerCvApprovals, trainerCvVersions, trainerEducation, trainerEmployment, trainerExperiences, trainerProfiles, trainerPublications } from "@/db/schema";
import { audit } from "./audit";
import type { Actor } from "./access";
import { hasConsent } from "./consent";
import { canonical, sha256 } from "./crypto";
import { cvPdf } from "./cv-pdf";
import { LIMITS, type CvContent, type CvItem, type CvKind, type CvLanguage, type CvMeta } from "./cv-content";
import { cvDocx } from "./docx";
import { env } from "./env";
import { UserError } from "./errors";
import { putFile, readFile } from "./files";
import { fmtDate, label, today } from "./labels";
import { notifyTrainer } from "./notify";
import { nextNumber } from "./numbering";

export type CvRow = typeof trainerCvVersions.$inferSelect;
export const contentOf = (r: CvRow) => r.content as CvContent;
export const metaOf = (r: CvRow): CvMeta => ({ cvNo: r.cvNo, kind: r.kind as CvKind, language: r.language as CvLanguage, updated: r.approvedAt ?? r.updatedAt, draft: r.status !== "approved" && r.status !== "superseded" });
export const hashContent = (c: CvContent) => sha256(canonical(c));
const year = (d: string | null) => d?.slice(0, 4) ?? null;
const join = (...x: (string | null | undefined | false)[]) => x.filter(Boolean).join(", ");
const clip = (s: string | null | undefined, n: number) => { const t = (s ?? "").trim(); if (!n || !t) return undefined; if (t.length <= n) return t; const cut = t.slice(0, n), at = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf("; ")); return at > n * 0.5 ? cut.slice(0, at + 1) : `${cut.slice(0, cut.lastIndexOf(" "))}…`; };

/** Menyusun isi CV hanya dari tabel profil profesional. Data kontak, pajak, dan rekening tidak pernah dibaca di sini. */
export async function buildContent(db: Db, trainerId: string, kind: CvKind, language: CvLanguage, focus?: { client: string; theme: string; competencyIds: string[] }): Promise<CvContent> {
  const [t] = await db.select().from(trainerProfiles).where(eq(trainerProfiles.id, trainerId));
  if (!t) throw new UserError("Trainer tidak ditemukan.");
  const L = LIMITS[kind], en = language === "en", now = en ? "present" : "sekarang";
  // Butir yang ditolak verifikator tidak pernah masuk CV. CV proposal hanya memuat pendidikan dan sertifikasi terverifikasi.
  const usable = <R extends { verificationStatus: string }>(rows: R[], strict = false) => rows.filter((r) => r.verificationStatus !== "rejected" && (!strict || kind !== "proposal" || r.verificationStatus === "verified"));
  const edu = usable(await db.select().from(trainerEducation).where(and(eq(trainerEducation.trainerId, trainerId), isNull(trainerEducation.deletedAt))).orderBy(desc(trainerEducation.graduationYear)), true);
  const emp = usable(await db.select().from(trainerEmployment).where(and(eq(trainerEmployment.trainerId, trainerId), isNull(trainerEmployment.deletedAt))).orderBy(desc(trainerEmployment.startsOn)));
  const exp = usable(await db.select().from(trainerExperiences).where(and(eq(trainerExperiences.trainerId, trainerId), isNull(trainerExperiences.deletedAt))).orderBy(desc(trainerExperiences.year)));
  const cert = usable(await db.select().from(trainerCertifications).where(and(eq(trainerCertifications.trainerId, trainerId), isNull(trainerCertifications.deletedAt))).orderBy(desc(trainerCertifications.issuedOn)), true).filter((c) => !c.validUntil || c.validUntil >= today());
  const pub = usable(await db.select().from(trainerPublications).where(and(eq(trainerPublications.trainerId, trainerId), isNull(trainerPublications.deletedAt))).orderBy(desc(trainerPublications.year)));
  const skills = await db.select({ s: trainerCompetencies, k: competencyTaxonomy }).from(trainerCompetencies).innerJoin(competencyTaxonomy, eq(competencyTaxonomy.id, trainerCompetencies.competencyId)).where(and(eq(trainerCompetencies.trainerId, trainerId), isNull(trainerCompetencies.deletedAt)));
  const wanted = new Set(focus?.competencyIds ?? []), rank = (id: string | null) => (id && wanted.has(id) ? 0 : 1);
  const item = (e: (typeof exp)[number]): CvItem => ({ ref: `experiences:${e.id}`, title: e.title, sub: join(e.underNda ? e.publicName : e.clientName, e.role !== "trainer" && label(e.role), e.durationHours ? `${e.durationHours} ${en ? "hours" : "jam"}` : null), when: e.year ? String(e.year) : undefined, text: clip(e.description, L.text), verified: e.verificationStatus === "verified" });
  const sorted = [...exp].sort((a, b) => rank(a.competencyId) - rank(b.competencyId) || (b.year ?? 0) - (a.year ?? 0));
  return {
    name: t.professionalName || t.fullName, titles: t.titles ?? "", headline: (en && t.headlineEn) || t.headline || "", summary: (language === "bilingual" && t.summaryEn ? `${t.summary ?? ""}\n${t.summaryEn}` : (en && t.summaryEn) || t.summary) ?? "", photo: Boolean(t.photoFileId) && (await hasConsent(db, trainerId, "photo")),
    base: join(t.currentPosition, t.currentOrganization, t.city), industries: t.industries, languages: t.languages, services: t.serviceTypes.map(label),
    competencies: skills.sort((a, b) => rank(a.k.id) - rank(b.k.id) || (b.s.verifiedLevel ?? b.s.selfLevel) - (a.s.verifiedLevel ?? a.s.selfLevel)).slice(0, L.competencies).map(({ s, k }) => ({ ref: `skills:${s.id}`, name: (en && k.nameEn) || k.name, level: s.verifiedLevel, verified: s.verifiedLevel !== null })),
    education: edu.slice(0, L.education).map((e) => ({ ref: `education:${e.id}`, title: join(e.degree, e.program), sub: e.institution, when: e.graduationYear ? String(e.graduationYear) : undefined, verified: e.verificationStatus === "verified" })),
    certifications: cert.slice(0, L.certifications).map((c) => ({ ref: `certifications:${c.id}`, title: c.name, sub: c.body, when: c.validUntil ? `${year(c.issuedOn) ?? ""}–${year(c.validUntil)}`.replace(/^–/, `${en ? "until" : "s.d."} `) : (year(c.issuedOn) ?? undefined), verified: c.verificationStatus === "verified" })),
    employment: emp.slice(0, L.employment).map((e) => ({ ref: `employment:${e.id}`, title: e.position, sub: join(e.underNda ? e.publicName : e.company, e.industry), when: `${year(e.startsOn)}–${year(e.endsOn) ?? now}`, text: clip([e.responsibilities, e.achievements, e.leadership].filter(Boolean).join("\n"), L.text), verified: e.verificationStatus === "verified" })),
    training: sorted.filter((e) => ["training", "speaking"].includes(e.kind)).slice(0, L.training).map(item), projects: sorted.filter((e) => ["consulting", "project"].includes(e.kind)).slice(0, L.projects).map(item),
    publications: pub.slice(0, L.publications).map((x) => ({ ref: `publications:${x.id}`, title: x.title, sub: join(x.kind === "award" && label("award"), x.issuer), when: x.year ? String(x.year) : undefined, verified: x.verificationStatus === "verified" })),
    ...(focus ? { focus: { client: focus.client, theme: focus.theme } } : {}),
  };
}
/** Data yang tidak boleh ada di CV, diperiksa juga pada teks bebas yang disunting manusia atau AI. */
export function forbiddenContent(c: CvContent): string | null {
  const text = JSON.stringify(c, (k, v: unknown) => (k === "ref" ? undefined : v));
  if (/(?<!\d)\d{16}(?!\d)/.test(text)) return "Ada deretan 16 angka yang menyerupai NIK, NPWP, atau nomor kartu.";
  if (/(?<!\d)\d{2}\.\d{3}\.\d{3}\.\d-\d{3}\.\d{3}(?!\d)/.test(text)) return "Ada nomor yang menyerupai NPWP.";
  if (/\b(no\.?\s*rek|rekening|NPWP|NIK)\b[^a-z]{0,12}\d{5,}/i.test(text)) return "Ada nomor rekening atau identitas.";
  if (/(?:\+62|62|0)8\d{2}[\s-]?\d{3,4}[\s-]?\d{3,5}/.test(text)) return "Ada nomor telepon pribadi.";
  if (/[\w.+-]+@[\w-]+\.[\w.]+/.test(text)) return "Ada alamat email pribadi.";
  return null;
}
export async function createCv(db: Db, actor: Actor, input: { trainerId: string; kind: CvKind; language: CvLanguage; proposalId?: string | null }) {
  let focus: Parameters<typeof buildContent>[4];
  if (input.kind === "proposal" && !input.proposalId) throw new UserError("CV khusus proposal harus dibuat dari halaman proposal.");
  if (input.proposalId) {
    const { requirementCompetencies } = await import("@/db/schema");
    const [r] = await db.select({ p: proposalRecords, q: clientRequirements }).from(proposalRecords).innerJoin(clientRequirements, eq(clientRequirements.id, proposalRecords.requirementId)).where(eq(proposalRecords.id, input.proposalId));
    if (!r) throw new UserError("Proposal tidak ditemukan.");
    focus = { client: r.p.recipient, theme: r.q.theme, competencyIds: (await db.select({ id: requirementCompetencies.competencyId }).from(requirementCompetencies).where(eq(requirementCompetencies.requirementId, r.q.id))).map((x) => x.id) };
  }
  const content = await buildContent(db, input.trainerId, input.kind, input.language, focus);
  if (!content.summary || !content.headline) throw new UserError("Headline dan ringkasan profil belum diisi.");
  const scope = and(eq(trainerCvVersions.trainerId, input.trainerId), eq(trainerCvVersions.kind, input.kind), eq(trainerCvVersions.language, input.language), input.proposalId ? eq(trainerCvVersions.proposalId, input.proposalId) : isNull(trainerCvVersions.proposalId));
  const [prev] = await db.select().from(trainerCvVersions).where(scope).orderBy(desc(trainerCvVersions.revision)).limit(1);
  if (prev && ["draft", "awaiting_trainer"].includes(prev.status)) throw new UserError(`${prev.cvNo} masih berjalan. Selesaikan atau buang versi itu dulu.`);
  const familyNo = prev?.familyNo ?? (await nextNumber(db, "cv")), revision = (prev?.revision ?? 0) + 1;
  const [t] = await db.select({ photo: trainerProfiles.photoFileId }).from(trainerProfiles).where(eq(trainerProfiles.id, input.trainerId));
  const [row] = await db.insert(trainerCvVersions).values({ cvNo: `${familyNo}-V${String(revision).padStart(2, "0")}`, familyNo, revision, trainerId: input.trainerId, kind: input.kind, language: input.language, proposalId: input.proposalId ?? null, content, contentSha256: hashContent(content), photoFileId: content.photo ? t!.photo : null, createdBy: actor.userId }).returning();
  if (prev?.status === "revision_requested") await db.update(trainerCvVersions).set({ status: "superseded" }).where(eq(trainerCvVersions.id, prev.id));
  await audit(db, actor, "cv.create", "trainer_cv_versions", row!.id, { cvNo: row!.cvNo, kind: input.kind });
  return row!;
}
export async function loadCv(db: Db, id: string) {
  const [r] = await db.select().from(trainerCvVersions).where(eq(trainerCvVersions.id, id));
  return r ?? null;
}
export type CvEdit = { headline?: string; summary?: string; photo?: boolean; include?: string[]; texts?: Record<string, string> };
/** Penyuntingan hanya mengubah redaksi dan memilih butir. Butir baru harus ditambahkan di profil, bukan di CV. */
export function applyEdit(c: CvContent, e: CvEdit): CvContent {
  const keep = e.include ? new Set(e.include) : null, edit = (items: CvItem[]) => items.filter((i) => !keep || keep.has(i.ref)).map((i) => (e.texts && i.ref in e.texts ? { ...i, text: tidy(e.texts[i.ref]).slice(0, 1500) || undefined } : i));
  return { ...c, headline: e.headline?.trim().slice(0, 200) || c.headline, summary: e.summary?.trim().slice(0, 3000) || c.summary, photo: e.photo === undefined ? c.photo : e.photo && c.photo, competencies: c.competencies.filter((k) => !keep || keep.has(k.ref)), education: edit(c.education), certifications: edit(c.certifications), employment: edit(c.employment), training: edit(c.training), projects: edit(c.projects), publications: edit(c.publications) };
}
export async function editCv(db: Db, actor: Actor, id: string, e: CvEdit, ai?: { jobId: string }) {
  const r = await loadCv(db, id);
  if (!r || r.status !== "draft") throw new UserError("Isi CV ini sudah terkunci. Buat versi baru untuk mengubahnya.");
  const content = applyEdit(contentOf(r), e), bad = forbiddenContent(content);
  if (bad) throw new UserError(`${bad} Hapus dari teks CV sebelum menyimpan.`);
  await db.update(trainerCvVersions).set({ content, contentSha256: hashContent(content), photoFileId: content.photo ? r.photoFileId : null, updatedAt: new Date(), ...(ai ? { aiJobId: ai.jobId, sourceNote: "Redaksi dibantu Claude dan ditinjau manusia" } : {}) }).where(eq(trainerCvVersions.id, id));
  await audit(db, actor, ai ? "cv.edit_ai" : "cv.edit", "trainer_cv_versions", id, { cvNo: r.cvNo });
}
export async function sendCv(db: Db, actor: Actor, id: string) {
  const r = await loadCv(db, id);
  if (!r || r.status !== "draft") throw new UserError("CV ini tidak lagi berupa draf.");
  const bad = forbiddenContent(contentOf(r));
  if (bad) throw new UserError(`${bad} Hapus dari teks CV sebelum mengirim.`);
  await db.update(trainerCvVersions).set({ status: "awaiting_trainer", updatedAt: new Date() }).where(eq(trainerCvVersions.id, id));
  if (actor.scope === "staff") await notifyTrainer(db, r.trainerId, { template: "cv.approval", key: `cv:${id}`, vars: { nama: contentOf(r).name, nomor: r.cvNo, tautan: `${env.appUrl()}/portal/cv/${id}` } });
  await audit(db, actor, "cv.send", "trainer_cv_versions", id, { cvNo: r.cvNo });
}
export async function renderCv(db: Db, r: CvRow) {
  const c = contentOf(r), photo = c.photo && r.photoFileId ? (await readFile(db, r.photoFileId))?.content ?? null : null;
  return { c, m: metaOf(r), photo };
}
/** Keputusan trainer atas isi yang persis dilihatnya. Setelah setuju, PDF dan DOCX disimpan sebagai potret yang tidak dapat diubah. */
export async function decideCv(db: Db, actor: Actor & { trainerId: string }, id: string, decision: "approved" | "revision_requested" | "declined", note: string | null, evidence: Record<string, unknown>) {
  const r = await loadCv(db, id);
  if (!r || r.trainerId !== actor.trainerId || r.status !== "awaiting_trainer") throw new UserError("CV ini sudah diputuskan. Muat ulang halaman.");
  if (decision !== "approved" && !note) throw new UserError("Tuliskan alasan atau bagian yang perlu diubah.");
  await db.insert(trainerCvApprovals).values({ cvVersionId: id, trainerId: actor.trainerId, decision, note, contentSha256: r.contentSha256, evidence });
  if (decision !== "approved") { await db.update(trainerCvVersions).set({ status: decision, updatedAt: new Date() }).where(eq(trainerCvVersions.id, id)); }
  else {
    const at = new Date(), { c, photo } = await renderCv(db, r), m = { ...metaOf(r), updated: at, draft: false }, base = { classification: "cv" as const, trainerId: r.trainerId, createdBy: actor.userId };
    const pdf = await putFile(db, { ...base, name: `${r.cvNo}.pdf`, mime: "application/pdf", content: await cvPdf(c, m, photo) });
    const docx = await putFile(db, { ...base, name: `${r.cvNo}.docx`, mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", content: cvDocx(c, m) });
    await db.update(trainerCvVersions).set({ status: "approved", approvedAt: at, updatedAt: at, pdfFileId: pdf.id, docxFileId: docx.id }).where(eq(trainerCvVersions.id, id));
    await db.update(trainerCvVersions).set({ status: "superseded" }).where(and(eq(trainerCvVersions.familyNo, r.familyNo), eq(trainerCvVersions.status, "approved"), ne(trainerCvVersions.id, id)));
  }
  await audit(db, actor, `cv.${decision}`, "trainer_cv_versions", id, { cvNo: r.cvNo, sha256: r.contentSha256 });
}
export const cvList = (db: Db, trainerId: string) => db.select().from(trainerCvVersions).where(and(eq(trainerCvVersions.trainerId, trainerId), ne(trainerCvVersions.status, "discarded"))).orderBy(desc(trainerCvVersions.createdAt));
export async function discardCv(db: Db, actor: Actor, id: string) {
  const done = await db.update(trainerCvVersions).set({ status: "discarded" }).where(and(eq(trainerCvVersions.id, id), inArray(trainerCvVersions.status, ["draft"]))).returning({ id: trainerCvVersions.id });
  if (!done.length) throw new UserError("Hanya draf yang dapat dibuang.");
  await audit(db, actor, "cv.discard", "trainer_cv_versions", id);
}
/** Yang perlu diketahui pemeriksa: butir yang belum diverifikasi RTI Institute. */
export const unverifiedItems = (c: CvContent) => [...c.education, ...c.certifications, ...c.employment, ...c.training, ...c.projects].filter((i) => !i.verified).map((i) => i.title);
export const cvFacts = (r: CvRow): [string, string][] => [["Nomor dokumen", r.cvNo], ["Jenis", label(r.kind)], ["Bahasa", label(r.language)], ["Status", label(r.status)], ["Disetujui", r.approvedAt ? fmtDate(r.approvedAt) : "Belum"], ["Sidik isi (SHA-256)", `${r.contentSha256.slice(0, 16)}…`]];
