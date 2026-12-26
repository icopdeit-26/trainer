import "server-only";
import { randomUUID } from "node:crypto";
import { and, asc, desc, eq, inArray, isNull } from "drizzle-orm";
import { asSystem, type Db } from "@/db/client";
import { clientRequirements, competencyTaxonomy, conflictOfInterest, requirementCertifications, requirementCompetencies, trainerAssignments, trainerAvailability, trainerCertifications, trainerCompetencies, trainerEmployment, trainerEvaluations, trainerExperiences, trainerFeeRates, trainerMatchingEvidence, trainerMatchingResults, trainerProfiles } from "@/db/schema";
import { audit } from "./audit";
import type { Actor } from "./access";
import { UserError } from "./errors";
import { label, levelName, today } from "./labels";
import { getSettings } from "./settings";

export const CRITERIA = { competency: "Kompetensi", industry: "Pengalaman industri", training: "Pengalaman pelatihan", certification: "Sertifikasi", availability: "Ketersediaan", performance: "Evaluasi kinerja", budget: "Anggaran" } as const;
export type Criterion = keyof typeof CRITERIA;
export type Weights = Record<Criterion, number>;
type Need = { competencyId: string; name: string; minLevel: number; mandatory: boolean };
type Evidence = { criterion: Criterion; entity?: string; entityId?: string; description: string; verified: boolean };
/** Hanya atribut yang relevan dengan pekerjaan. Tidak ada usia, jenis kelamin, agama, kesehatan, atau foto di struktur ini. */
export type Candidate = {
  id: string; industries: string[]; modes: string[]; services: string[]; languages: string[]; travelReady: boolean; city: string | null;
  skills: { id: string; competencyId: string; self: number; verified: number | null }[]; experiences: { id: string; title: string; year: number | null; industry: string | null; competencyId: string | null; theme: string | null; verified: boolean }[]; jobs: { id: string; position: string; industry: string | null; verified: boolean }[];
  certs: { id: string; name: string; validUntil: string | null; verified: boolean }[]; busy: { status: string; assignment: boolean }[]; conflicts: string[]; performance: { average: number; samples: number } | null; feePerDay: number | null;
};
export type Request = { clientName: string; industry: string | null; theme: string; startsOn: string | null; endsOn: string | null; method: string; location: string | null; language: string; needs: Need[]; certifications: { name: string; mandatory: boolean }[]; feeBudget: number | null; day: string };
export type Match = { eligible: boolean; gates: { label: string; ok: boolean }[]; score: number; breakdown: Record<Criterion, number>; confidence: "high" | "medium" | "low"; reason: string; gaps: string[]; availability: string; evidence: Evidence[] };

const norm = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();
const STOP = new Set(["dan", "untuk", "bagi", "yang", "dengan", "pada", "pelatihan", "training", "workshop", "of", "the", "for", "in", "di"]);
const tokens = (s: string) => new Set(norm(s).split(" ").filter((w) => w.length > 2 && !STOP.has(w)));
const similar = (a: string, b: string) => { const x = norm(a), y = norm(b); return Boolean(x && y) && (x.includes(y) || y.includes(x)); };
const company = (s: string) => norm(s).replace(/\b(pt|tbk|persero|cv|bank)\b/g, " ").replace(/\s+/g, " ").trim();

/** Fungsi murni supaya setiap skor dapat dihitung ulang dan diuji. */
export function score(r: Request, c: Candidate, weights: Weights): Match {
  const ev: Evidence[] = [], gaps: string[] = [], b = {} as Record<Criterion, number>;
  const level = (id: string) => { const s = c.skills.find((k) => k.competencyId === id); return s ? { ...s, value: s.verified ?? Math.max(1, s.self - 1) } : null; };
  // Kompetensi: penilaian diri yang belum diverifikasi dihitung satu tingkat lebih rendah.
  const needs = r.needs.map((n) => { const s = level(n.competencyId); const ok = Boolean(s && s.value >= n.minLevel); if (s) ev.push({ criterion: "competency", entity: "skills", entityId: s.id, description: `${n.name}: ${s.verified ? `terverifikasi ${levelName(s.verified)}` : `penilaian diri ${levelName(s.self)}, belum diverifikasi`}`, verified: s.verified !== null }); if (!ok) gaps.push(`${n.name} (minimal ${levelName(n.minLevel)})`); return { n, ok, part: s ? Math.min(1, s.value / n.minLevel) : 0 }; });
  b.competency = needs.length ? needs.reduce((x, k) => x + k.part * (k.n.mandatory ? 2 : 1), 0) / needs.reduce((x, k) => x + (k.n.mandatory ? 2 : 1), 0) : 0;
  const ind = r.industry ?? "", own = c.industries.some((i) => similar(i, ind)), jobs = c.jobs.filter((j) => j.industry && similar(j.industry, ind)), expInd = c.experiences.filter((e) => e.industry && similar(e.industry, ind));
  b.industry = ind ? Math.min(1, (own ? 0.3 : 0) + Math.min(0.45, jobs.length * 0.3) + Math.min(0.4, expInd.length * 0.1)) : 0.5;
  jobs.slice(0, 2).forEach((j) => ev.push({ criterion: "industry", entity: "employment", entityId: j.id, description: `${j.position}, industri ${j.industry}`, verified: j.verified }));
  if (expInd.length) ev.push({ criterion: "industry", description: `${expInd.length} program untuk industri ${ind}`, verified: expInd.some((e) => e.verified) });
  if (ind && b.industry === 0) gaps.push(`Pengalaman di industri ${ind}`);
  const themes = tokens(r.theme), ids = new Set(r.needs.map((n) => n.competencyId)), thisYear = Number(r.day.slice(0, 4));
  const relevant = c.experiences.map((e) => { const t = tokens(`${e.title} ${e.theme ?? ""}`), hit = [...themes].filter((w) => t.has(w)).length; const fit = (e.competencyId && ids.has(e.competencyId)) || (themes.size > 0 && hit / themes.size >= 0.5); return fit ? { e, w: (e.year && thisYear - e.year <= 3 ? 1 : 0.6) * (e.verified ? 1 : 0.7) } : null; }).filter((x) => x !== null).sort((x, y) => y.w - x.w);
  b.training = Math.min(1, relevant.reduce((n, x) => n + x.w, 0) / 4);
  relevant.slice(0, 3).forEach(({ e }) => ev.push({ criterion: "training", entity: "experiences", entityId: e.id, description: `${e.title}${e.year ? ` (${e.year})` : ""}`, verified: e.verified }));
  if (!relevant.length) gaps.push("Pengalaman pelatihan yang serupa");
  const until = r.endsOn ?? r.day, active = c.certs.filter((x) => !x.validUntil || x.validUntil >= until);
  const certs = r.certifications.map((q) => { const hit = active.find((x) => similar(x.name, q.name)); if (hit) ev.push({ criterion: "certification", entity: "certifications", entityId: hit.id, description: `${hit.name}${hit.validUntil ? `, berlaku sampai ${hit.validUntil}` : ""}`, verified: hit.verified }); else gaps.push(`Sertifikasi ${q.name} yang masih berlaku`); return { q, hit }; });
  b.certification = certs.length ? certs.reduce((n, x) => n + (x.hit ? (x.hit.verified ? 1 : 0.6) : 0), 0) / certs.length : Math.min(1, active.filter((x) => x.verified).length * 0.4 + active.length * 0.1);
  const clash = c.busy.some((x) => x.assignment || ["unavailable", "confirmed", "on_assignment"].includes(x.status)), soft = c.busy.some((x) => ["reserved", "tentative"].includes(x.status)), open = c.busy.some((x) => x.status === "available");
  const availability = !r.startsOn ? "unknown" : clash ? "unavailable" : soft ? "tentative" : open ? "available" : "unknown";
  b.availability = { available: 1, tentative: 0.6, unknown: 0.5, unavailable: 0 }[availability]!;
  ev.push({ criterion: "availability", description: { available: "Trainer menandai tanggal ini tersedia", tentative: "Ada jadwal sementara pada tanggal ini", unknown: "Kalender belum diisi untuk tanggal ini", unavailable: "Ada penugasan atau tanggal tidak tersedia" }[availability]!, verified: availability !== "unknown" });
  b.performance = c.performance ? Math.max(0, Math.min(1, (c.performance.average - 1) / 4)) : 0.5;
  ev.push({ criterion: "performance", description: c.performance ? `Rata-rata ${c.performance.average.toFixed(2)} dari 5 pada evaluasi terverifikasi` : "Belum ada evaluasi terverifikasi yang cukup; dinilai netral", verified: Boolean(c.performance) });
  b.budget = r.feeBudget && c.feePerDay ? (c.feePerDay <= r.feeBudget ? 1 : Math.max(0, 1 - (c.feePerDay - r.feeBudget) / r.feeBudget)) : 0.5;
  // Nilai honorarium tidak ikut ditulis karena pembaca hasil belum tentu berwenang melihatnya.
  ev.push({ criterion: "budget", description: r.feeBudget && c.feePerDay ? (b.budget === 1 ? "Tarif berada dalam anggaran" : "Tarif di atas anggaran") : "Tarif atau anggaran belum tersedia; dinilai netral", verified: Boolean(c.feePerDay) });
  const mustSkill = needs.filter((x) => x.n.mandatory), mustCert = certs.filter((x) => x.q.mandatory), conflict = c.conflicts.some((o) => company(o) && company(o) === company(r.clientName));
  const gates = [...mustSkill.map((x) => ({ label: `${x.n.name} minimal ${levelName(x.n.minLevel)}`, ok: x.ok })), ...mustCert.map((x) => ({ label: `Sertifikasi ${x.q.name} aktif`, ok: Boolean(x.hit) })), { label: "Tidak ada konflik kepentingan aktif dengan klien", ok: !conflict }, { label: "Tidak ada jadwal yang bentrok", ok: availability !== "unavailable" }];
  const total = Object.values(weights).reduce((x, y) => x + y, 0) || 1;
  const points = (Object.keys(CRITERIA) as Criterion[]).reduce((n, k) => n + b[k] * weights[k], 0) / total * 100;
  const proven = ev.filter((e) => ["competency", "industry", "training", "certification"].includes(e.criterion)), share = proven.length ? proven.filter((e) => e.verified).length / proven.length : 0;
  const confidence = share >= 0.6 && availability !== "unknown" ? "high" : share >= 0.3 ? "medium" : "low";
  const top = (Object.keys(CRITERIA) as Criterion[]).filter((k) => b[k] >= 0.6 && !["budget"].includes(k)).sort((x, y) => b[y] * weights[y] - b[x] * weights[x]).slice(0, 3).map((k) => CRITERIA[k].toLowerCase());
  return { eligible: gates.every((g) => g.ok), gates, score: Math.round(points * 10) / 10, breakdown: Object.fromEntries(Object.entries(b).map(([k, v]) => [k, Math.round(v * 1000) / 1000])) as Record<Criterion, number>, confidence, reason: top.length ? `Kuat pada ${top.join(", ")}.` : "Belum ada kriteria yang menonjol.", gaps: gaps.slice(0, 10), availability, evidence: ev };
}

export async function loadRequest(db: Db, id: string): Promise<{ row: typeof clientRequirements.$inferSelect; request: Request }> {
  const [row] = await db.select().from(clientRequirements).where(and(eq(clientRequirements.id, id), isNull(clientRequirements.deletedAt)));
  if (!row) throw new UserError("Kebutuhan klien tidak ditemukan.");
  const needs = await db.select({ competencyId: requirementCompetencies.competencyId, name: competencyTaxonomy.name, minLevel: requirementCompetencies.minLevel, mandatory: requirementCompetencies.mandatory }).from(requirementCompetencies).innerJoin(competencyTaxonomy, eq(competencyTaxonomy.id, requirementCompetencies.competencyId)).where(eq(requirementCompetencies.requirementId, id)).orderBy(desc(requirementCompetencies.mandatory), asc(competencyTaxonomy.name));
  const certifications = await db.select({ name: requirementCertifications.name, mandatory: requirementCertifications.mandatory }).from(requirementCertifications).where(eq(requirementCertifications.requirementId, id));
  return { row, request: { clientName: row.clientName, industry: row.industry, theme: row.theme, startsOn: row.startsOn, endsOn: row.endsOn ?? row.startsOn, method: row.method, location: row.location, language: row.language, needs, certifications, feeBudget: row.trainerFeeBudget, day: today() } };
}
/** Data dibaca sebagai sistem karena honorarium dan evaluasi tidak boleh terbuka bagi pemanggil; hanya skor yang dikembalikan. */
async function loadCandidates(db: Db, r: Request): Promise<Candidate[]> {
  const cfg = await getSettings(db), min = Number(cfg["evaluation.min_sample"]);
  const list = await db.select().from(trainerProfiles).where(and(eq(trainerProfiles.status, "active"), isNull(trainerProfiles.deletedAt)));
  if (!list.length) return [];
  const ids = list.map((t) => t.id), group = <R extends { trainerId: string }>(rows: R[]) => { const m = new Map<string, R[]>(); for (const x of rows) m.set(x.trainerId, [...(m.get(x.trainerId) ?? []), x]); return m; };
  const [skills, exps, jobs, certs, avail, asg, coi, evals, fees] = [
    group(await db.select().from(trainerCompetencies).where(and(inArray(trainerCompetencies.trainerId, ids), isNull(trainerCompetencies.deletedAt)))), group(await db.select().from(trainerExperiences).where(and(inArray(trainerExperiences.trainerId, ids), isNull(trainerExperiences.deletedAt)))), group(await db.select().from(trainerEmployment).where(and(inArray(trainerEmployment.trainerId, ids), isNull(trainerEmployment.deletedAt)))),
    group(await db.select().from(trainerCertifications).where(and(inArray(trainerCertifications.trainerId, ids), isNull(trainerCertifications.deletedAt)))), group(await db.select().from(trainerAvailability).where(inArray(trainerAvailability.trainerId, ids))), group(await db.select().from(trainerAssignments).where(and(inArray(trainerAssignments.trainerId, ids), inArray(trainerAssignments.status, ["accepted", "confirmed"])))),
    group(await db.select().from(conflictOfInterest).where(and(inArray(conflictOfInterest.trainerId, ids), eq(conflictOfInterest.status, "conflict"), isNull(conflictOfInterest.deletedAt)))), group(await db.select().from(trainerEvaluations).where(and(inArray(trainerEvaluations.trainerId, ids), eq(trainerEvaluations.status, "verified")))), group(await db.select().from(trainerFeeRates).where(and(inArray(trainerFeeRates.trainerId, ids), eq(trainerFeeRates.status, "approved"), isNull(trainerFeeRates.deletedAt)))),
  ];
  const overlap = (a: string, b: string) => Boolean(r.startsOn && a <= (r.endsOn ?? r.startsOn) && b >= r.startsOn), ok = (x: { verificationStatus: string }) => x.verificationStatus !== "rejected", v = (x: { verificationStatus: string }) => x.verificationStatus === "verified";
  return list.map((t) => {
    const e = (evals.get(t.id) ?? []).filter((x) => x.source !== "self" && (x.source !== "participant" || x.sampleSize >= min)), n = e.reduce((x, y) => x + y.sampleSize, 0);
    const f = (fees.get(t.id) ?? []).filter((x) => x.validFrom <= r.day && (!x.validUntil || x.validUntil >= r.day)).map((x) => (x.unit === "day" ? x.amount : x.unit === "hour" ? x.amount * 8 : null)).filter((x) => x !== null);
    return {
      id: t.id, industries: t.industries, modes: t.deliveryModes, services: t.serviceTypes, languages: t.instructionLanguages.length ? t.instructionLanguages : t.languages, travelReady: t.travelReady, city: t.city,
      skills: (skills.get(t.id) ?? []).map((s) => ({ id: s.id, competencyId: s.competencyId, self: s.selfLevel, verified: s.verifiedLevel })), experiences: (exps.get(t.id) ?? []).filter(ok).map((x) => ({ id: x.id, title: x.title, year: x.year, industry: x.industry, competencyId: x.competencyId, theme: x.theme, verified: v(x) })), jobs: (jobs.get(t.id) ?? []).filter(ok).map((x) => ({ id: x.id, position: x.position, industry: x.industry, verified: v(x) })),
      certs: (certs.get(t.id) ?? []).filter(ok).map((x) => ({ id: x.id, name: x.name, validUntil: x.validUntil, verified: v(x) })), busy: [...(avail.get(t.id) ?? []).filter((x) => overlap(x.startsOn, x.endsOn)).map((x) => ({ status: x.status, assignment: false })), ...(asg.get(t.id) ?? []).filter((x) => overlap(x.startsOn, x.endsOn)).map(() => ({ status: "confirmed", assignment: true }))],
      conflicts: (coi.get(t.id) ?? []).filter((x) => !x.endsOn || x.endsOn >= r.day).map((x) => x.organization), performance: n > 0 ? { average: e.reduce((x, y) => x + y.average * y.sampleSize, 0) / n, samples: n } : null, feePerDay: f.length ? Math.min(...f) : null,
    };
  });
}
export const weightsOf = (cfg: Record<string, string>) => Object.fromEntries((Object.keys(CRITERIA) as Criterion[]).map((k) => [k, Number(cfg[`match.${k}`])])) as Weights;
/** Semua trainer aktif dinilai; hanya yang teratas disimpan dan ditampilkan. */
export const KEEP = 30;
export async function runMatching(actor: Actor, requirementId: string) {
  return asSystem(async (db) => {
    const { request, row } = await loadRequest(db, requirementId);
    if (!request.needs.length) throw new UserError("Tambahkan minimal satu kompetensi yang dibutuhkan sebelum menjalankan matching.");
    const weights = weightsOf(await getSettings(db)), runId = randomUUID();
    const all = (await loadCandidates(db, request)).map((c) => ({ c, m: score(request, c, weights) })).sort((a, b) => Number(b.m.eligible) - Number(a.m.eligible) || b.m.score - a.m.score || a.c.id.localeCompare(b.c.id)), results = all.slice(0, KEEP), eligible = all.filter((x) => x.m.eligible).length;
    for (const [i, { c, m }] of results.entries()) {
      const [res] = await db.insert(trainerMatchingResults).values({ requirementId, runId, trainerId: c.id, eligible: m.eligible, gates: m.gates, score: m.score, breakdown: m.breakdown, confidence: m.confidence, rank: i + 1, reason: m.reason, gaps: m.gaps, availability: m.availability, weights, createdBy: actor.userId }).returning({ id: trainerMatchingResults.id });
      if (m.evidence.length) await db.insert(trainerMatchingEvidence).values(m.evidence.map((e) => ({ resultId: res!.id, criterion: e.criterion, entity: e.entity ?? null, entityId: e.entityId ?? null, description: e.description, verified: e.verified })));
    }
    await audit(db, actor, "matching.run", "client_requirements", requirementId, { requirementNo: row.requirementNo, runId, assessed: all.length, eligible, saved: results.length, weights });
    return { runId, total: all.length, eligible, saved: results.length };
  }, actor.userId);
}
export type MatchRow = typeof trainerMatchingResults.$inferSelect & { name: string; trainerNo: string; headline: string | null; city: string | null; evidence: (typeof trainerMatchingEvidence.$inferSelect)[] };
export async function latestRun(db: Db, requirementId: string): Promise<MatchRow[]> {
  const [last] = await db.select({ runId: trainerMatchingResults.runId }).from(trainerMatchingResults).where(eq(trainerMatchingResults.requirementId, requirementId)).orderBy(desc(trainerMatchingResults.createdAt)).limit(1);
  if (!last) return [];
  const rows = await db.select({ r: trainerMatchingResults, name: trainerProfiles.fullName, pro: trainerProfiles.professionalName, trainerNo: trainerProfiles.trainerNo, headline: trainerProfiles.headline, city: trainerProfiles.city }).from(trainerMatchingResults).innerJoin(trainerProfiles, eq(trainerProfiles.id, trainerMatchingResults.trainerId)).where(eq(trainerMatchingResults.runId, last.runId)).orderBy(asc(trainerMatchingResults.rank));
  const ev = rows.length ? await db.select().from(trainerMatchingEvidence).where(inArray(trainerMatchingEvidence.resultId, rows.map((x) => x.r.id))) : [];
  return rows.map((x) => ({ ...x.r, name: x.pro || x.name, trainerNo: x.trainerNo, headline: x.headline, city: x.city, evidence: ev.filter((e) => e.resultId === x.r.id) }));
}
export const needText = (n: Need) => `${n.name}, minimal ${levelName(n.minLevel)}${n.mandatory ? " (wajib)" : ""}`;
export const methodText = (r: typeof clientRequirements.$inferSelect) => [label(r.method), r.location].filter(Boolean).join(", ");
