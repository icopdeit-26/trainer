import { eq } from "drizzle-orm";
import { ActionForm, Submit } from "@/components/forms";
import { PerformanceView } from "@/components/trend";
import { Area, Badge, Field, PageHead, Panel, Select } from "@/components/ui";
import { trainerAssignments } from "@/db/schema";
import { INDICATORS, performance } from "@/lib/assignments";
import { asActor, requireTrainer } from "@/lib/auth";
import { fmtNumber, label } from "@/lib/labels";
import { respond, selfEvaluate } from "../actions";

export default async function MyEvaluations() {
  const a = await requireTrainer(), d = await asActor(a, async (db) => ({ p: await performance(db, a.trainerId), work: await db.select().from(trainerAssignments).where(eq(trainerAssignments.status, "completed")) }));
  const open = d.work.filter((w) => !d.p.rows.some((r) => r.e.assignmentId === w.id && r.e.source === "self")), shown = d.p.rows.filter((r) => r.e.source === "self" || r.e.status !== "submitted");
  return (
    <><PageHead title="Evaluasi" intro="Dipakai untuk pengembangan. Tidak ada sanksi yang diputuskan dari satu evaluasi atau dari AI." />
      <Panel title="Kinerja terverifikasi"><PerformanceView p={d.p} /></Panel>
      <Panel title="Umpan balik per penugasan">{shown.length === 0 ? <p className="py-3 text-muted">Belum ada umpan balik.</p> : shown.map(({ e, no, title }) => <div key={e.id} className="border-b border-line py-5 last:border-0"><div className="flex flex-wrap justify-between gap-3"><h3 className="text-xl">{title}</h3><Badge value={e.status} /></div><p className="text-sm text-muted">{no}. Penilai: {label(e.source).toLowerCase()}, {e.sampleSize} responden. Rata-rata {fmtNumber(e.average, 2)}.</p>{e.comment && <p className="mt-2">{e.comment}</p>}{e.reviewNote && <p className="mt-2 text-sm text-muted">Catatan peninjau: {e.reviewNote}</p>}{e.response && <p className="notice mt-3"><strong>Tanggapan Anda:</strong> {e.response}</p>}
        {e.source !== "self" && !e.response && <ActionForm action={respond} className="mt-4 grid gap-3 md:max-w-2xl" label={`Tanggapi ${no}`}><input type="hidden" name="id" value={e.id} /><Area label="Tanggapan" name="response" id={`r-${e.id}`} rows={3} required minLength={10} /><label className="flex items-center gap-3"><input type="checkbox" name="dispute" />Saya meminta evaluasi ini dikoreksi</label><div><Submit className="btn btn-line btn-sm">Kirim tanggapan</Submit></div></ActionForm>}</div>)}</Panel>
      {open.length > 0 && <Panel title="Evaluasi diri" note="Nilai 1 sampai 5. Tidak dihitung dalam skor kinerja."><ActionForm action={selfEvaluate} clear className="grid gap-5"><Select name="assignmentId" label="Penugasan" options={open.map((w) => [w.id, `${w.assignmentNo}, ${w.title}`])} /><div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{Object.entries(INDICATORS).filter(([k]) => !k.includes("satisfaction")).map(([k, l]) => <Field key={k} label={l} name={k} type="number" min={1} max={5} step={1} />)}</div><Area label="Catatan" name="comment" rows={3} /><div><Submit>Simpan evaluasi diri</Submit></div></ActionForm></Panel>}</>
  );
}
