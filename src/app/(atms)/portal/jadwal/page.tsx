import { asc, gte } from "drizzle-orm";
import { ActionForm, ConfirmAction, Submit } from "@/components/forms";
import { Badge, Field, PageHead, Panel, Select, Table } from "@/components/ui";
import { trainerAvailability } from "@/db/schema";
import { asActor, requireTrainer } from "@/lib/auth";
import { fmtRange, today } from "@/lib/labels";
import { addAvailability, dropAvailability } from "../actions";

export default async function Availability() {
  const a = await requireTrainer(), rows = await asActor(a, (db) => db.select().from(trainerAvailability).where(gte(trainerAvailability.endsOn, today())).orderBy(asc(trainerAvailability.startsOn)));
  return (
    <><PageHead title="Ketersediaan" intro="Bagikan hanya status tersedia atau tidak. Anda tidak perlu menjelaskan agenda pribadi." />
      <Panel title="Tambah rentang tanggal"><ActionForm action={addAvailability} clear className="grid items-end gap-4 md:grid-cols-2 lg:grid-cols-[1fr_1fr_1fr_1.3fr_auto]"><Field label="Dari" name="startsOn" type="date" required /><Field label="Sampai" name="endsOn" type="date" /><Select name="status" label="Status" options={[["available", "Tersedia"], ["tentative", "Tersedia sementara"], ["unavailable", "Tidak tersedia"]]} value="available" /><Field label="Catatan untuk diri sendiri" name="note" maxLength={120} /><Submit>Simpan</Submit></ActionForm></Panel>
      <Panel title="Jadwal mendatang" flush><Table rows={rows} empty="Kalender Anda masih kosong." columns={[{ head: "Tanggal", cell: (r) => fmtRange(r.startsOn, r.endsOn) }, { head: "Status", cell: (r) => <Badge value={r.status} /> }, { head: "Catatan", cell: (r) => r.note ?? "–" }, { head: "", cell: (r) => (r.assignmentId ? "Dari penugasan" : <ConfirmAction action={dropAvailability} fields={{ id: r.id }} trigger="Hapus" title="Hapus jadwal" text="Rentang ini tidak lagi dipakai saat mencocokkan jadwal." confirm="Hapus" />) }]} /></Panel>
      <p className="text-sm text-muted">Ingin melihat penugasan di kalender ponsel? <a className="font-semibold text-royal underline" href="/api/kalender">Unduh berkas kalender (.ics)</a>.</p></>
  );
}
