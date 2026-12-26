import type { FormState } from "@/lib/action";
import type { aiProcessingJobs } from "@/db/schema";
import { USE_CASES, type UseCaseCode } from "@/lib/ai/use-cases";
import { fmtDateTime } from "@/lib/labels";
import { ActionForm, Submit } from "./forms";
import { Badge } from "./ui";

type Job = typeof aiProcessingJobs.$inferSelect;
const NAMES: Record<string, string> = { headline: "Headline", summary: "Ringkasan", items: "Butir", missing: "Informasi yang belum ada", body: "Isi", subject: "Subjek", background: "Latar belakang", approach: "Pendekatan", objectives: "Tujuan", agenda: "Agenda", method: "Metode", programs: "Program", mappings: "Usulan kompetensi", matches: "Padanan", candidates: "Kandidat", alternatives: "Alternatif", limitations: "Keterbatasan", strengths: "Kekuatan", improvements: "Perlu ditingkatkan", plans: "Rencana", highlights: "Sorotan", risks: "Risiko", emphasize: "Pengalaman yang ditonjolkan", competencies: "Kompetensi", text: "", title: "", topics: "", concerns: "Perhatian", reason: "", rationale: "", education: "Pendidikan", employment: "Pengalaman kerja", certifications: "Sertifikasi", experiences: "Pengalaman" };
const HIDE = new Set(["ref", "evidence"]);
export function AiValue({ v }: { v: unknown }): React.ReactNode {
  if (v === null || v === "") return "–";
  if (Array.isArray(v)) return v.length ? <ul className="grid list-disc gap-1.5 pl-5">{v.map((x, i) => <li key={i}><AiValue v={x} /></li>)}</ul> : "–";
  if (typeof v === "object") return <div className="grid gap-1">{Object.entries(v).filter(([k]) => !HIDE.has(k)).map(([k, x]) => <div key={k}>{NAMES[k] !== "" && <span className="font-semibold">{NAMES[k] ?? k}: </span>}<AiValue v={x} /></div>)}</div>;
  return <span className="whitespace-pre-line">{String(v)}</span>;
}
/** Hasil Claude selalu berstatus usulan. Klaim tanpa sumber ditampilkan dan menutup tombol terima. */
export function AiReview({ jobs, action, accept = "Terima dan terapkan" }: { jobs: Job[]; action: (s: FormState, f: FormData) => Promise<FormState>; accept?: string }) {
  return <div className="grid gap-6">{jobs.map((j) => { const bad = Array.isArray(j.findings) ? (j.findings as string[]) : []; return (
    <div key={j.id} className="raised"><div className="flex flex-wrap items-center justify-between gap-2"><p className="font-semibold">Usulan Claude: {USE_CASES[j.useCase as UseCaseCode]?.label ?? j.useCase}</p><span className="text-sm text-muted">{j.jobNo} · {fmtDateTime(j.createdAt)} <Badge value={j.status} /></span></div>
      {bad.length > 0 && <p role="alert" className="notice notice-bad mt-3">Ada klaim yang tidak ditemukan di sumber: <strong>{bad.join(", ")}</strong>. Usulan ini hanya dapat ditolak.</p>}
      <div className="mt-3 text-[0.95rem]"><AiValue v={j.output} /></div>
      {j.status === "awaiting_review" && <div className="mt-4 flex flex-wrap gap-3">{bad.length === 0 && <ActionForm action={action}><input type="hidden" name="id" value={j.id} /><input type="hidden" name="decision" value="accept" /><Submit className="btn btn-primary btn-sm">{accept}</Submit></ActionForm>}<ActionForm action={action}><input type="hidden" name="id" value={j.id} /><input type="hidden" name="decision" value="reject" /><Submit className="btn btn-line btn-sm">Tolak</Submit></ActionForm></div>}
    </div>); })}</div>;
}
