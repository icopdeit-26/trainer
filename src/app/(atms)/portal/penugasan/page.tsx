import { asc, desc } from "drizzle-orm";
import { ActionForm, ConfirmAction, Submit } from "@/components/forms";
import { Badge, Facts, PageHead, Panel, Table } from "@/components/ui";
import { trainerAssignments, trainingEvents } from "@/db/schema";
import { asActor, requireTrainer } from "@/lib/auth";
import { fmtDate, fmtDateTime, fmtRange, label } from "@/lib/labels";
import { answerWork } from "../actions";

export default async function MyAssignments() {
  const a = await requireTrainer(), d = await asActor(a, async (db) => ({ rows: await db.select().from(trainerAssignments).orderBy(desc(trainerAssignments.startsOn)), events: await db.select().from(trainingEvents).orderBy(asc(trainingEvents.startsAt)) }));
  const open = d.rows.filter((r) => ["requested", "accepted", "confirmed"].includes(r.status)).reverse(), past = d.rows.filter((r) => !open.includes(r));
  return (
    <><PageHead title="Penugasan" />
      {open.length === 0 && <p className="mb-8 text-muted">Belum ada penugasan aktif.</p>}
      {open.map((r) => <Panel key={r.id} title={r.title} note={`${r.assignmentNo} · ${r.clientName}`} action={<Badge value={r.status} />}>
        <Facts items={[["Tanggal", fmtRange(r.startsOn, r.endsOn)], ["Pelaksanaan", [label(r.mode), r.location].filter(Boolean).join(", ")], ["Peran", label(r.role)], ["Batas materi", fmtDate(r.preparationDue)], ["Petunjuk", r.instructions], ...(r.statusNote ? [["Catatan", r.statusNote] as [string, string]] : [])]} />
        {d.events.some((e) => e.assignmentId === r.id) && <ul className="mt-5 grid gap-1.5 text-[0.95rem]">{d.events.filter((e) => e.assignmentId === r.id).map((e) => <li key={e.id}><span className="font-semibold">{fmtDateTime(e.startsAt)}</span>: {e.title}{e.location ? `, ${e.location}` : ""}</li>)}</ul>}
        {r.status === "requested" && <div className="mt-5 flex flex-wrap gap-3"><ActionForm action={answerWork}><input type="hidden" name="id" value={r.id} /><input type="hidden" name="answer" value="ya" /><Submit>Terima penugasan</Submit></ActionForm><ConfirmAction action={answerWork} fields={{ id: r.id, answer: "tidak" }} trigger="Tolak" className="btn btn-line" title="Tolak penugasan" text="Tim akan mencari pengganti." reason="Alasan" confirm="Tolak penugasan" /></div>}
      </Panel>)}
      <Panel title="Riwayat" flush><Table rows={past} empty="Belum ada riwayat." columns={[{ head: "Penugasan", cell: (r) => <>{r.title}<span className="block text-sm text-muted">{r.assignmentNo}</span></> }, { head: "Klien", cell: (r) => r.clientName }, { head: "Tanggal", cell: (r) => fmtRange(r.startsOn, r.endsOn) }, { head: "Status", cell: (r) => <Badge value={r.status} /> }]} /></Panel></>
  );
}
