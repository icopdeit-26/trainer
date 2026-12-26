import { desc, eq, inArray } from "drizzle-orm";
import Link from "next/link";
import { ActionForm, ConfirmAction, Submit } from "@/components/forms";
import { Badge, Field, PageHead, Panel, Table } from "@/components/ui";
import { trainerAssignments, trainerEvaluations, trainerProfiles } from "@/db/schema";
import { INDICATORS } from "@/lib/assignments";
import { asActor, can, requirePerm } from "@/lib/auth";
import { fmtNumber, label } from "@/lib/labels";
import { decideEvaluation } from "../actions";

export default async function Evaluations() {
  const a = await requirePerm("evaluations.read"), q = (st: string[]) => (db: Parameters<Parameters<typeof asActor>[1]>[0]) => db.select({ e: trainerEvaluations, no: trainerAssignments.assignmentNo, title: trainerAssignments.title, name: trainerProfiles.fullName }).from(trainerEvaluations).innerJoin(trainerAssignments, eq(trainerAssignments.id, trainerEvaluations.assignmentId)).innerJoin(trainerProfiles, eq(trainerProfiles.id, trainerEvaluations.trainerId)).where(inArray(trainerEvaluations.status, st)).orderBy(desc(trainerEvaluations.createdAt)).limit(60);
  const open = (await asActor(a, q(["submitted", "disputed"]))).filter((r) => r.e.source !== "self"), done = (await asActor(a, q(["verified", "rejected"]))).map((r) => ({ ...r, id: r.e.id }));
  return (
    <><PageHead title="Evaluasi" intro="Skor kinerja hanya memakai evaluasi yang diverifikasi oleh orang yang berbeda dari pencatatnya." />
      <Panel title="Menunggu keputusan">{open.length ? open.map((r) => <div key={r.e.id} className="border-b border-line py-5 last:border-0"><div className="flex flex-wrap justify-between gap-3"><h3 className="text-xl">{r.name}</h3><Badge value={r.e.status} /></div><p className="text-sm text-muted">{r.no}, {r.title}. {label(r.e.source)}, {r.e.sampleSize} responden, rata-rata {fmtNumber(r.e.average, 2)}.</p><p className="mt-2 text-[0.95rem]">{Object.entries(r.e.scores as Record<string, number>).map(([k, v]) => `${INDICATORS[k]} ${fmtNumber(v, 1)}`).join(", ")}</p>{r.e.comment && <p className="mt-2">{r.e.comment}</p>}{r.e.response && <p className="notice notice-warn mt-3"><strong>Tanggapan trainer:</strong> {r.e.response}</p>}
        {can(a, "evaluations.verify") && <div className="mt-4 flex flex-wrap items-end gap-3"><ActionForm action={decideEvaluation} className="grid items-end gap-3 md:grid-cols-[20rem_auto]" label={`Verifikasi ${r.no}`}><input type="hidden" name="id" value={r.e.id} /><input type="hidden" name="decision" value="verified" /><Field label={r.e.status === "disputed" ? "Dasar keputusan (wajib)" : "Catatan"} name="note" required={r.e.status === "disputed"} /><Submit className="btn btn-primary btn-sm">Verifikasi</Submit></ActionForm><ConfirmAction action={decideEvaluation} fields={{ id: r.e.id, decision: "rejected" }} trigger="Tidak dipakai" title="Keluarkan dari skor" text="Evaluasi tetap tersimpan, tetapi tidak dihitung." reason="Dasar keputusan" confirm="Simpan" /></div>}</div>) : <p className="py-3 text-muted">Tidak ada evaluasi yang menunggu.</p>}</Panel>
      <Panel title="Sudah diputuskan" flush><Table rows={done} empty="Belum ada." columns={[{ head: "Trainer", cell: (r) => <Link className="font-semibold text-royal underline" href={`/app/trainer/${r.e.trainerId}?bagian=kinerja`}>{r.name}</Link> }, { head: "Penugasan", cell: (r) => r.no }, { head: "Penilai", cell: (r) => label(r.e.source) }, { head: "Rata-rata", num: true, cell: (r) => fmtNumber(r.e.average, 2) }, { head: "Status", cell: (r) => <Badge value={r.e.status} /> }]} /></Panel></>
  );
}
