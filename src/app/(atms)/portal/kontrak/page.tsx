import { and, desc, isNull } from "drizzle-orm";
import { ActionForm, ConfirmAction, Submit } from "@/components/forms";
import { Badge, PageHead, Panel, Table } from "@/components/ui";
import { RecordForm } from "@/components/record-form";
import { conflictOfInterest, trainerContracts, trainerNda } from "@/db/schema";
import { asActor, requireTrainer } from "@/lib/auth";
import { fileLink } from "@/lib/files";
import { fmtDate, fmtDateTime, label } from "@/lib/labels";
import { RESOURCES } from "@/lib/resources";
import { answerAgreement, removeItem, saveItem } from "../actions";

export default async function Contracts() {
  const a = await requireTrainer(), d = await asActor(a, async (db) => ({ contracts: await db.select().from(trainerContracts).where(isNull(trainerContracts.deletedAt)).orderBy(desc(trainerContracts.createdAt)), nda: await db.select().from(trainerNda).orderBy(desc(trainerNda.createdAt)), coi: await db.select().from(conflictOfInterest).where(and(isNull(conflictOfInterest.deletedAt))).orderBy(desc(conflictOfInterest.createdAt)) }));
  const docs = [...d.nda.map((n) => ({ id: n.id, kind: "nda", no: `NDA ${n.ndaVersion}`, title: "Perjanjian kerahasiaan", body: n.body, extra: [] as [string, string | null][], until: n.validUntil, status: n.status, at: n.respondedAt, file: null as string | null })), ...d.contracts.map((c) => ({ id: c.id, kind: "contract", no: c.contractNo, title: `${c.title} (${label(c.kind).toLowerCase()})`, body: c.body ?? "", extra: [["Pembayaran", c.paymentTerms], ["Pembatalan", c.cancellationTerms], ["Perjalanan dan akomodasi", c.travelTerms]] as [string, string | null][], until: c.endsOn, status: c.status, at: c.respondedAt, file: c.fileId }))];
  return (
    <><PageHead title="Kontrak" intro="Baca seluruh naskah sebelum menjawab. Persetujuan di portal ini tercatat bersama sidik dokumen dan waktu, tetapi bukan tanda tangan elektronik tersertifikasi." />
      {docs.length === 0 && <p className="mb-8 text-muted">Belum ada dokumen perjanjian.</p>}
      {docs.map((x) => <Panel key={x.id} title={x.title} note={x.no} action={<Badge value={x.status} />}>
        <details open={x.status === "sent"}><summary className="min-h-11 py-2 font-semibold text-royal">Baca naskah</summary><div className="mt-2 max-h-[28rem] overflow-y-auto rounded-xl border border-line p-5 whitespace-pre-line" tabIndex={0} role="region" aria-label={`Naskah ${x.no}`}>{x.body}{x.extra.filter(([, v]) => v).map(([k, v]) => <p key={k} className="mt-4"><strong>{k}</strong>{"\n"}{v}</p>)}</div></details>
        <p className="mt-3 text-sm text-muted">{x.until ? `Berlaku sampai ${fmtDate(x.until)}. ` : ""}{x.at ? `Dijawab ${fmtDateTime(x.at)}. ` : ""}{x.file && <a className="font-semibold text-royal underline" href={fileLink(x.file, a.userId)}>Buka lampiran</a>}</p>
        {x.status === "sent" && <div className="mt-4 flex flex-wrap gap-3"><ActionForm action={answerAgreement} className="grid gap-4"><input type="hidden" name="id" value={x.id} /><input type="hidden" name="kind" value={x.kind} /><input type="hidden" name="answer" value="ya" /><label className="flex gap-3"><input type="checkbox" required className="mt-1" />Saya sudah membaca dan menyetujui naskah ini.</label><div><Submit>Setujui</Submit></div></ActionForm><ConfirmAction action={answerAgreement} fields={{ id: x.id, kind: x.kind, answer: "tidak" }} trigger="Tolak" className="btn btn-line self-end" title="Tolak perjanjian" text="Tim RTI Institute akan menghubungi Anda untuk membahasnya." confirm="Tolak" /></div>}
      </Panel>)}
      <Panel title="Deklarasi benturan kepentingan" note="Laporkan hubungan dengan organisasi yang mungkin menjadi klien atau pesaing." flush><Table rows={d.coi} empty="Belum ada deklarasi." columns={[{ head: "Organisasi", cell: (r) => r.organization }, { head: "Hubungan", cell: (r) => r.relationship }, { head: "Berakhir", cell: (r) => fmtDate(r.endsOn) }, { head: "Status", cell: (r) => <Badge value={r.status} /> }, { head: "", cell: (r) => (r.status === "declared" ? <ConfirmAction action={removeItem} fields={{ id: r.id, resource: "conflicts" }} trigger="Hapus" title="Hapus deklarasi" text="Hapus hanya bila deklarasi ini keliru." confirm="Hapus" /> : null) }]} />
        <details className="mt-4"><summary className="min-h-11 py-2 font-semibold text-royal">Tambah deklarasi</summary><div className="mt-3"><RecordForm fields={RESOURCES.conflicts!.fields.filter((f) => !f.staffOnly)} options={{}} record={null} action={saveItem} submit="Simpan deklarasi" extra={<><input type="hidden" name="resource" value="conflicts" /><input type="hidden" name="step" value="/portal/kontrak" /></>} /></div></details></Panel></>
  );
}
