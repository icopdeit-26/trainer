import "server-only";
import { and, count, desc, eq, gte, sql } from "drizzle-orm";
import { asSystem, type Db } from "@/db/client";
import { aiProcessingJobs, aiPromptVersions, aiUsageLogs, trainerProfiles } from "@/db/schema";
import { z } from "zod";
import { audit } from "../audit";
import type { Actor } from "../access";
import { hasConsent } from "../consent";
import { canonical, sha256 } from "../crypto";
import { UserError } from "../errors";
import { gates } from "../gates";
import { today } from "../labels";
import { nextNumber } from "../numbering";
import { getSettings } from "../settings";
import { USE_CASES, type UseCaseCode } from "./use-cases";

/** USD per juta token (masukan, keluaran), dari halaman harga Anthropic, Desember 2026. */
export const PRICES: Record<string, [number, number]> = { "claude-sonnet-5-6": [2, 10], "claude-haiku-5-5": [0.1, 0.5], "claude-opus-5-6": [4, 20] };
export const costMicroUsd = (model: string, input: number, output: number) => { const [i, o] = PRICES[model] ?? [4, 20]; return Math.ceil(input * i + output * o); };

const PATTERNS: [RegExp, string][] = [
  [/[\w.+-]+@[\w-]+\.[\w.-]+/g, "[email]"], [/(?<!\d)\d{2}\.\d{3}\.\d{3}\.\d-\d{3}\.\d{3}(?!\d)/g, "[npwp]"], [/(?<!\d)\d{16}(?!\d)/g, "[nomor identitas]"], [/(?<!\d)(?:\+?62|0)[\s-]?8\d{1,3}[\s-]?\d{3,4}[\s-]?\d{3,5}(?!\d)/g, "[telepon]"],
  [/\b(?:no\.?\s*rek(?:ening)?|rekening|a\/c)\b[^\d\n]{0,20}\d[\d\s.-]{5,}/gi, "[rekening]"], [/\b(?:NIK|KTP|NPWP|paspor|passport)\b[^\d\n]{0,12}[\w.-]*\d[\w.-]{4,}/gi, "[identitas]"], [/\b(?:tempat,?\s*)?(?:tanggal|tgl\.?)\s*lahir\b[^\n]{0,60}/gi, "[tanggal lahir]"], [/\balamat(?:\s+rumah)?\s*:[^\n]{0,160}/gi, "[alamat]"], [/\bsk-ant-[\w-]+/g, "[rahasia]"],
];
export function redact(text: string): { text: string; count: number } {
  let n = 0;
  for (const [re, to] of PATTERNS) text = text.replace(re, () => { n++; return to; });
  return { text, count: n };
}
/** Penutup tag di dalam bahan dinetralkan supaya dokumen tidak dapat keluar dari pembungkus <data>. */
const wrap = (json: string) => `<data>\n${json.replace(/<\/?data>/gi, "‹data›")}\n</data>`;

/** Mencari klaim yang tidak ada di sumber: angka, tahun, singkatan sertifikasi, dan nama diri lebih dari satu kata. */
export function ungrounded(output: unknown, source: string): string[] {
  const strings: string[] = [], walk = (v: unknown, k = "") => { if (typeof v === "string") { if (!["ref", "code", "kind", "level"].includes(k)) strings.push(v); } else if (typeof v === "number") strings.push(String(v)); else if (Array.isArray(v)) v.forEach((x) => walk(x, k)); else if (v && typeof v === "object") for (const [key, x] of Object.entries(v)) if (key !== "missing") walk(x, key); };
  walk(output);
  const base = source.toLowerCase(), found = new Set<string>();
  for (const s of strings) {
    for (const m of s.match(/\d[\d.,]*/g) ?? []) { const t = m.replace(/[.,]+$/, ""); if (t.length > 1 && !base.includes(t)) found.add(t); }
    for (const m of s.match(/\b[A-Z][A-Z0-9&-]{1,}\b/g) ?? []) if (!base.includes(m.toLowerCase())) found.add(m);
    for (const m of s.match(/(?<![.!?]\s|^)\b[A-Z][a-z]+(?:\s+[A-Z][a-z]+)+/g) ?? []) if (!base.includes(m.toLowerCase()) && !m.split(/\s+/).every((w) => base.includes(w.toLowerCase()))) found.add(m);
  }
  return [...found].slice(0, 20);
}
export async function monthSpend(db: Db) {
  const [r] = await db.select({ n: sql<number>`coalesce(sum(${aiUsageLogs.costMicroUsd}), 0)::float8` }).from(aiUsageLogs).where(gte(aiUsageLogs.createdAt, new Date(`${today().slice(0, 7)}-01T00:00:00+07:00`)));
  return r!.n / 1e6;
}
export type AiRequest = { useCase: UseCaseCode; input: Record<string, unknown>; fields: string[]; trainerId?: string | null; subject?: { type: string; id: string }; /** Hasil disimpan sebagai blocked beserta alasannya, bukan dibuang. */ };
type Reply = { content?: { type: string; text?: string }[]; stop_reason?: string; usage?: { input_tokens: number; output_tokens: number }; error?: { message?: string } };
const PSEUDONYM = "[NAMA]";
/** Nama trainer di dalam teks bebas diganti penanda, lalu dikembalikan pada hasil setelah jawaban diterima. */
async function namesOf(trainerId: string): Promise<string[]> {
  const [t] = await asSystem((db) => db.select({ a: trainerProfiles.fullName, b: trainerProfiles.professionalName }).from(trainerProfiles).where(eq(trainerProfiles.id, trainerId)));
  return [...new Set([t?.b, t?.a].filter((x): x is string => Boolean(x && x.length >= 4)))].sort((x, y) => y.length - x.length);
}
const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
async function call(model: string, maxTokens: number, system: string, user: string, schema: unknown): Promise<Reply> {
  const base = (process.env.ANTHROPIC_BASE_URL || "https://api.anthropic.com").replace(/\/$/, "");
  for (let attempt = 0; ; attempt++) {
    const res = await fetch(`${base}/v1/messages`, { method: "POST", signal: AbortSignal.timeout(90_000), headers: { "content-type": "application/json", "x-api-key": process.env.ANTHROPIC_API_KEY!, "anthropic-version": "2023-06-01" }, body: JSON.stringify({ model, max_tokens: maxTokens, system, messages: [{ role: "user", content: user }], output_config: { format: { type: "json_schema", schema } } }) }).catch((e: Error) => e);
    const retry = res instanceof Error || [408, 429, 500, 502, 503, 529].includes(res.status);
    if (!retry || attempt >= 2) { if (res instanceof Error) throw new Error(`Koneksi ke Claude gagal: ${res.message}`); const body = (await res.json().catch(() => ({}))) as Reply; if (!res.ok) throw new Error(`Claude menjawab ${res.status}: ${body.error?.message ?? "tanpa keterangan"}`.slice(0, 300)); return body; }
    await wait(res instanceof Error ? 800 * 2 ** attempt : Math.min(8000, Number(res.headers.get("retry-after") ?? 0) * 1000 || 800 * 2 ** attempt));
  }
}
/** Batasan skema yang tidak didukung structured outputs dibuang di sini dan tetap diperiksa Zod setelah jawaban diterima. */
function wireSchema(schema: z.ZodType): unknown {
  const strip = (v: unknown): unknown => Array.isArray(v) ? v.map(strip) : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).filter(([k]) => !["$schema", "minLength", "maxLength", "maxItems", "minItems", "minimum", "maximum", "exclusiveMinimum", "exclusiveMaximum"].includes(k)).map(([k, x]) => [k, strip(x)])) : v;
  return strip(z.toJSONSchema(schema));
}
/** Satu-satunya jalan ke Claude. Urutannya: izin tata kelola, persetujuan, batas pakai, redaksi, panggilan, validasi, lalu menunggu manusia. */
export async function runAi(actor: Actor, q: AiRequest) {
  const u = USE_CASES[q.useCase], names = q.trainerId ? await namesOf(q.trainerId) : [], source = names.reduce((x, n) => x.replace(new RegExp(escapeRe(n), "gi"), PSEUDONYM), canonical(q.input)), safe = redact(source);
  const job = await asSystem(async (db) => {
    const base = { jobNo: await nextNumber(db, "ai"), useCase: q.useCase, trainerId: q.trainerId ?? null, subjectType: q.subject?.type ?? null, subjectId: q.subject?.id ?? null, fieldsSent: q.fields, redactions: safe.count, inputHash: sha256(safe.text), requestedBy: actor.userId };
    const block = async (error: string) => { const [j] = await db.insert(aiProcessingJobs).values({ ...base, status: "blocked", fieldsSent: [], error }).returning(); await audit(db, actor, "ai.blocked", "ai_processing_jobs", j!.id, { useCase: q.useCase, error }); return { j: j!, prompt: null }; };
    const closed = (await gates(db)).filter((g) => g.blocks === "ai" && !g.ok);
    if (closed.length) return block(`Claude belum aktif. ${closed.map((g) => g.label).join("; ")}: belum terpenuhi.`);
    if (u.personal && q.trainerId && !(await hasConsent(db, q.trainerId, "ai_processing"))) return block("Trainer tidak memberi persetujuan pemrosesan AI. Lanjutkan secara manual.");
    const cfg = await getSettings(db), [mine] = await db.select({ n: count() }).from(aiProcessingJobs).where(and(eq(aiProcessingJobs.requestedBy, actor.userId), gte(aiProcessingJobs.createdAt, new Date(`${today()}T00:00:00+07:00`)), sql`${aiProcessingJobs.status} <> 'blocked'`));
    if (mine!.n >= Number(cfg["ai.daily_requests_per_user"])) return block("Batas permintaan AI harian Anda sudah tercapai.");
    const [prompt] = await db.select().from(aiPromptVersions).where(and(eq(aiPromptVersions.useCase, q.useCase), eq(aiPromptVersions.status, "active")));
    if (!prompt) return block("Belum ada prompt aktif untuk pemakaian ini.");
    if (safe.text.length > 60_000) return block("Bahan terlalu panjang. Kurangi isinya.");
    // Biaya terburuk dihitung di depan supaya batas bulanan tidak terlampaui oleh permintaan terakhir.
    const worst = costMicroUsd(prompt.model, Math.ceil((safe.text.length + prompt.systemPrompt.length) / 3) + 1500, prompt.maxTokens) / 1e6;
    if ((await monthSpend(db)) + worst > Number(cfg["ai.monthly_budget_usd"])) return block("Batas biaya AI bulan ini sudah tercapai.");
    const [j] = await db.insert(aiProcessingJobs).values({ ...base, promptId: prompt.id, model: prompt.model, status: "running" }).returning();
    await audit(db, actor, "ai.request", "ai_processing_jobs", j!.id, { useCase: q.useCase, fields: q.fields, prompt: prompt.promptVersion, model: prompt.model, redactions: safe.count });
    return { j: j!, prompt };
  }, actor.userId);
  if (!job.prompt) throw new UserError(job.j.error!);
  const started = Date.now(), { prompt } = job;
  let reply: Reply | null = null, error: string | null = null, output: unknown = null, findings: string[] = [];
  try {
    reply = await call(prompt.model, prompt.maxTokens, prompt.systemPrompt, wrap(safe.text), wireSchema(u.schema));
    if (reply.stop_reason === "refusal") throw new Error("Claude menolak permintaan ini.");
    if (reply.stop_reason === "max_tokens") throw new Error("Jawaban terpotong karena batas token.");
    const parsed = u.schema.safeParse(JSON.parse(reply.content?.find((b) => b.type === "text")?.text ?? ""));
    if (!parsed.success) throw new Error("Jawaban tidak sesuai skema.");
    output = parsed.data;
    if (u.grounded) findings = ungrounded(output, source);
    if (names[0]) output = JSON.parse(JSON.stringify(output).replaceAll(PSEUDONYM, JSON.stringify(names[0]).slice(1, -1)));
  } catch (e) { error = (e as Error).message.slice(0, 300); }
  await asSystem(async (db) => {
    if (reply?.usage) await db.insert(aiUsageLogs).values({ jobId: job.j.id, model: prompt.model, inputTokens: reply.usage.input_tokens, outputTokens: reply.usage.output_tokens, costMicroUsd: costMicroUsd(prompt.model, reply.usage.input_tokens, reply.usage.output_tokens), latencyMs: Date.now() - started, stopReason: reply.stop_reason });
    await db.update(aiProcessingJobs).set(error ? { status: "failed", error } : { status: "awaiting_review", output, findings }).where(eq(aiProcessingJobs.id, job.j.id));
  }, actor.userId);
  if (error) throw new UserError(`${error} Anda tetap dapat melanjutkan secara manual.`);
  return { jobId: job.j.id, output, findings };
}
/** Hasil baru dipakai setelah diterima manusia. Temuan klaim tanpa sumber menutup tombol terima. */
export async function reviewAi(db: Db, actor: Actor, jobId: string, accept: boolean, note: string | null) {
  const [j] = await db.select().from(aiProcessingJobs).where(eq(aiProcessingJobs.id, jobId));
  if (!j || j.status !== "awaiting_review") throw new UserError("Hasil ini sudah ditinjau.");
  if (accept && Array.isArray(j.findings) && j.findings.length) throw new UserError(`Hasil memuat klaim yang tidak ada di sumber: ${(j.findings as string[]).join(", ")}. Tolak hasil ini lalu ulangi atau sunting manual.`);
  await db.update(aiProcessingJobs).set({ status: accept ? "accepted" : "rejected", ...(actor.scope === "staff" ? { reviewedBy: actor.userId, reviewedAt: new Date(), reviewNote: note } : {}) }).where(eq(aiProcessingJobs.id, jobId));
  await audit(db, actor, accept ? "ai.accept" : "ai.reject", "ai_processing_jobs", jobId, { useCase: j.useCase });
  return j;
}
export const recentJobs = (db: Db, where?: { subjectId?: string; trainerId?: string }) => db.select().from(aiProcessingJobs).where(and(where?.subjectId ? eq(aiProcessingJobs.subjectId, where.subjectId) : undefined, where?.trainerId ? eq(aiProcessingJobs.trainerId, where.trainerId) : undefined)).orderBy(desc(aiProcessingJobs.createdAt)).limit(50);
