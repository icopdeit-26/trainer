import "server-only";
import { eq, sql } from "drizzle-orm";
import { unzipSync } from "fflate";
import type { Db } from "@/db/client";
import { competencyTaxonomy, trainerDocuments, trainerProfiles } from "@/db/schema";
import type { Actor } from "../access";
import { performance, INDICATORS } from "../assignments";
import { buildContent, contentOf, editCv, loadCv, type CvEdit } from "../cv";
import type { CvItem } from "../cv-content";
import { UserError } from "../errors";
import { readFile } from "../files";
import { latestRun, loadRequest, needText } from "../matching";
import type { AiRequest } from "./gateway";
import type { UseCaseCode } from "./use-cases";

const items = (list: CvItem[]) => list.map((i) => ({ ref: i.ref, title: i.title, organization: i.sub ?? "", period: i.when ?? "", text: i.text ?? "" }));
/** Nama diganti kode supaya Claude tidak menerima identitas yang tidak dibutuhkannya. */
export async function trainerInput(db: Db, useCase: UseCaseCode, trainerId: string): Promise<AiRequest> {
  const c = await buildContent(db, trainerId, "detailed", "id"), fields = ["titles", "headline", "summary", "competencies", "education", "certifications", "employment", "training", "projects"];
  const base = { titles: c.titles, headline: c.headline, summary: c.summary, competencies: c.competencies.map((k) => k.name), education: items(c.education), certifications: items(c.certifications), employment: items(c.employment).slice(0, 15), training: items(c.training).slice(0, 25), projects: items(c.projects).slice(0, 15) };
  if (useCase === "competency_mapping") return { useCase, trainerId, subject: { type: "trainer_profiles", id: trainerId }, fields: [...fields, "taxonomy"], input: { ...base, taxonomy: (await db.select({ code: competencyTaxonomy.code, name: competencyTaxonomy.name }).from(competencyTaxonomy).where(eq(competencyTaxonomy.status, "active"))) } };
  if (useCase === "evaluation_summary" || useCase === "development_suggest") {
    const p = await performance(db, trainerId), verified = p.rows.filter((r) => r.e.status === "verified");
    if (!verified.length && useCase === "evaluation_summary") throw new UserError("Belum ada evaluasi terverifikasi.");
    return { useCase, trainerId, subject: { type: "trainer_profiles", id: trainerId }, fields: ["evaluations.scores", "evaluations.comment", "competencies"], input: { competencies: base.competencies, averages: p.by.map((x) => ({ indicator: x.name, average: Number(x.value.toFixed(2)) })), evaluations: verified.map((r) => ({ source: r.e.source, respondents: r.e.sampleSize, scores: Object.fromEntries(Object.entries(r.e.scores as object).map(([k, v]) => [INDICATORS[k], v])), comment: r.e.comment ?? "" })) } };
  }
  return { useCase, trainerId, subject: { type: "trainer_profiles", id: trainerId }, fields, input: base };
}
export async function cvInput(db: Db, useCase: "cv_polish" | "cv_translate" | "proposal_cv", cvId: string): Promise<AiRequest> {
  const r = await loadCv(db, cvId);
  if (!r || r.status !== "draft") throw new UserError("Claude hanya dapat membantu CV yang masih draf.");
  const c = contentOf(r), all = items([...c.employment, ...c.training, ...c.projects]);
  return { useCase, trainerId: r.trainerId, subject: { type: "trainer_cv_versions", id: cvId }, fields: ["headline", "summary", "competencies", "employment", "training", "projects", ...(useCase === "proposal_cv" ? ["requirement.theme"] : [])], input: { headline: c.headline, summary: c.summary, titles: c.titles, competencies: c.competencies.map((k) => k.name), certifications: c.certifications.map((k) => k.title), items: useCase === "proposal_cv" ? all : all.filter((i) => i.text), ...(useCase === "proposal_cv" && c.focus ? { requirement: { theme: c.focus.theme } } : {}) } };
}
/** Menerapkan hasil yang sudah diterima. Ref yang tidak dikenal diabaikan, jadi AI tidak dapat menambah butir. */
export async function applyToCv(db: Db, actor: Actor, cvId: string, jobId: string, useCase: string, output: Record<string, unknown>) {
  const e: CvEdit = {};
  if (typeof output.headline === "string") e.headline = output.headline;
  if (typeof output.summary === "string") e.summary = output.summary;
  if (Array.isArray(output.items)) e.texts = Object.fromEntries((output.items as { ref: string; text: string }[]).map((i) => [i.ref, i.text]));
  if (useCase === "proposal_cv" && Array.isArray(output.emphasize)) { const c = contentOf((await loadCv(db, cvId))!), known = new Set([...c.training, ...c.projects].map((i) => i.ref)), pick = (output.emphasize as string[]).filter((x) => known.has(x)); if (pick.length >= 3) e.include = [...pick, ...[...c.employment, ...c.education, ...c.certifications, ...c.publications].map((i) => i.ref), ...c.competencies.map((k) => k.ref)]; }
  await editCv(db, actor, cvId, e, { jobId });
}
export async function matchInput(db: Db, requirementId: string): Promise<AiRequest> {
  const { request } = await loadRequest(db, requirementId), rows = (await latestRun(db, requirementId)).filter((r) => r.eligible).slice(0, 5);
  if (!rows.length) throw new UserError("Belum ada kandidat yang memenuhi syarat.");
  // Penjelasan ini memuat data beberapa trainer; hanya mereka yang menyetujui pemrosesan AI yang diikutkan.
  const ok = new Set((await db.execute<{ id: string }>(sql`select id from trainer_profiles where consent_active(id, 'ai_processing')`)).rows.map((x) => x.id)), used = rows.filter((r) => ok.has(r.trainerId));
  if (!used.length) throw new UserError("Tidak ada kandidat teratas yang menyetujui pemrosesan AI.");
  return { useCase: "match_rationale", subject: { type: "client_requirements", id: requirementId }, fields: ["requirement", "match.score", "match.breakdown", "match.evidence", "match.gaps"], input: { requirement: { theme: request.theme, industry: request.industry, needs: request.needs.map(needText), certifications: request.certifications.map((x) => x.name) }, candidates: used.map((r) => ({ ref: `K${r.rank}`, score: r.score, breakdown: r.breakdown, confidence: r.confidence, gaps: r.gaps, evidence: r.evidence.filter((x) => x.criterion !== "budget").map((x) => ({ criterion: x.criterion, description: x.description, verified: x.verified })) })) } };
}
/** Teks CV lama. PDF tidak diurai di server; trainer dapat menempelkan teksnya. */
export async function legacyCvText(db: Db, documentId: string) {
  const [d] = await db.select().from(trainerDocuments).where(eq(trainerDocuments.id, documentId)), f = d && (await readFile(db, d.fileId));
  if (!f) throw new UserError("Dokumen tidak ditemukan.");
  if (f.mime !== "application/zip" || !f.name.toLowerCase().endsWith(".docx")) throw new UserError("Ekstraksi otomatis hanya untuk DOCX. Untuk PDF, salin teksnya ke kolom yang tersedia.");
  const xml = unzipSync(f.content, { filter: (x) => x.name === "word/document.xml" })["word/document.xml"];
  if (!xml) throw new UserError("Isi dokumen tidak dapat dibaca.");
  return new TextDecoder().decode(xml).replace(/<\/w:p>/g, "\n").replace(/<w:tab\/>/g, " ").replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/\n{3,}/g, "\n\n").slice(0, 40_000);
}
export async function aggregateInput(db: Db): Promise<Record<string, unknown>> {
  const { rows } = await db.execute<{ name: string; trainers: number }>(sql`select k.name, count(*)::int trainers from trainer_competencies c join competency_taxonomy k on k.id = c.competency_id join trainer_profiles t on t.id = c.trainer_id where t.status = 'active' and c.deleted_at is null group by k.name order by 2 desc limit 40`);
  const [t] = await db.select({ active: sql<number>`count(*) filter (where ${trainerProfiles.status} = 'active')::int`, total: sql<number>`count(*)::int` }).from(trainerProfiles).where(sql`${trainerProfiles.deletedAt} is null`);
  return { trainers: t, competencies: rows };
}
