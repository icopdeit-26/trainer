import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { ActionForm, Submit } from "@/components/forms";
import { Area, Badge, Facts, Field, PageHead, Panel, Select, Table } from "@/components/ui";
import { securityIncidents } from "@/db/schema";
import { asActor, can, requirePerm } from "@/lib/auth";
import { uuidOr404 } from "@/lib/http";
import { fmtDateTime, label } from "@/lib/labels";
import { incidentLog, STAGES } from "@/lib/privacy";
import { notifyIncident, stepIncident } from "../../actions";

export default async function Incident({ params }: { params: Promise<{ id: string }> }) {
  const a = await requirePerm("incidents.read"), id = uuidOr404((await params).id), d = await asActor(a, async (db) => ({ i: (await db.select().from(securityIncidents).where(eq(securityIncidents.id, id)))[0], log: await incidentLog(db, id) }));
  if (!d.i) notFound();
  const i = d.i, late = i.notifyDueAt && !i.authorityNotifiedAt && i.notifyDueAt < new Date();
  return <><PageHead title={i.title} back={{ href: "/app/insiden", label: "Insiden" }} intro={<span className="inline-flex gap-3">{i.incidentNo} <Badge value={i.severity} /> {i.closedAt ? "Ditutup" : label(i.stage)}</span>} />
    {i.notifyDueAt && !i.authorityNotifiedAt && <p className={`notice mb-7 ${late ? "notice-bad" : "notice-warn"}`}>Pemberitahuan tertulis kepada subjek data dan lembaga yang berwenang harus dikirim sebelum <strong>{fmtDateTime(i.notifyDueAt)}</strong>.</p>}
    <Panel title="Rincian"><Facts items={[["Uraian", i.description], ["Terdeteksi", fmtDateTime(i.detectedAt)], ["Dipastikan", fmtDateTime(i.confirmedAt)], ["Data terdampak", i.dataAffected], ["Jumlah subjek", i.subjectsAffected], ["Dampak", i.impact], ["Akar masalah", i.rootCause], ["Tindakan perbaikan", i.correctiveAction], ["Lembaga diberi tahu", fmtDateTime(i.authorityNotifiedAt)], ["Subjek diberi tahu", fmtDateTime(i.subjectsNotifiedAt)]]} /></Panel>
    {!i.closedAt && can(a, "incidents.write") && <><Panel title="Perbarui penanganan"><ActionForm action={stepIncident} className="grid gap-5 md:grid-cols-2"><input type="hidden" name="id" value={id} /><Select name="stage" label="Tahap" value={i.stage} options={STAGES.map((x) => [x, label(x)])} /><Field label="Jumlah subjek terdampak" name="subjectsAffected" type="number" min={0} defaultValue={i.subjectsAffected ?? ""} /><div className="md:col-span-2"><Area label="Catatan tahap ini" name="note" rows={3} required hint="Sebutkan lokasi bukti yang diamankan." /></div><Area label="Data terdampak" name="dataAffected" rows={2} defaultValue={i.dataAffected ?? ""} /><Area label="Dampak" name="impact" rows={2} defaultValue={i.impact ?? ""} /><Area label="Akar masalah" name="rootCause" rows={2} defaultValue={i.rootCause ?? ""} /><Area label="Tindakan perbaikan" name="correctiveAction" rows={2} defaultValue={i.correctiveAction ?? ""} /><div className="grid gap-1 md:col-span-2">{!i.confirmedAt && <label className="flex min-h-11 items-center gap-3"><input type="checkbox" name="confirmed" />Pastikan sebagai kegagalan pelindungan data pribadi. Tenggat 3 x 24 jam mulai berjalan.</label>}{i.confirmedAt && !i.authorityNotifiedAt && <label className="flex min-h-11 items-center gap-3"><input type="checkbox" name="authorityNotified" />Lembaga yang berwenang sudah diberi tahu secara tertulis</label>}<label className="flex min-h-11 items-center gap-3"><input type="checkbox" name="close" />Tutup insiden</label></div><div><Submit>Simpan</Submit></div></ActionForm></Panel>
      {i.confirmedAt && <Panel title="Beri tahu trainer terdampak" note="Pesan memuat data yang terungkap, waktu dan cara kejadian, penanganan, serta kontak."><ActionForm action={notifyIncident} className="grid gap-5"><input type="hidden" name="id" value={id} /><Area label="Nomor trainer" name="trainers" rows={3} required placeholder="TRN-2027-0001, TRN-2027-0002" /><Area label="Upaya penanganan dan pemulihan" name="handling" rows={3} required /><div><Submit>Antrekan pemberitahuan</Submit></div></ActionForm></Panel>}</>}
    <Panel title="Kronologi" flush><Table rows={d.log} empty="" columns={[{ head: "Waktu", cell: (r) => fmtDateTime(r.createdAt) }, { head: "Tahap", cell: (r) => label(r.stage) }, { head: "Catatan", cell: (r) => r.note }]} /></Panel></>;
}
