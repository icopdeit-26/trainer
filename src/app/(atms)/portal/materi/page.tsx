import { and, desc, isNull } from "drizzle-orm";
import { ConfirmAction } from "@/components/forms";
import { RecordForm } from "@/components/record-form";
import { Badge, PageHead, Panel, Table } from "@/components/ui";
import { knowledgeAssets } from "@/db/schema";
import { asActor, requireTrainer } from "@/lib/auth";
import { fileLink } from "@/lib/files";
import { label } from "@/lib/labels";
import { optionLabel, RESOURCES } from "@/lib/resources";
import { removeItem, saveItem } from "../actions";

export default async function Knowledge() {
  const a = await requireTrainer(), rows = await asActor(a, (db) => db.select().from(knowledgeAssets).where(and(isNull(knowledgeAssets.deletedAt))).orderBy(desc(knowledgeAssets.createdAt)));
  const own = RESOURCES.assets!.fields.find((f) => f.name === "ownership")!, open = (r: (typeof rows)[number]) => (r.fileId ? <a className="font-semibold text-royal underline" href={fileLink(r.fileId, a.userId)}>{r.title}</a> : <span className="font-semibold">{r.title}</span>);
  return (
    <><PageHead title="Berbagi pengetahuan" intro="Mengunggah materi tidak memindahkan hak milik. RTI Institute hanya memakainya sesuai hak penggunaan yang Anda tuliskan." />
      <Panel title="Materi dari komunitas" flush><Table rows={rows.filter((r) => r.trainerId !== a.trainerId)} empty="Belum ada materi yang dibagikan." columns={[{ head: "Materi", cell: open }, { head: "Jenis", cell: (r) => label(r.kind) }, { head: "Penyusun", cell: (r) => r.author }, { head: "Hak penggunaan", cell: (r) => r.usageRights }]} /></Panel>
      <Panel title="Materi saya" flush><Table rows={rows.filter((r) => r.trainerId === a.trainerId)} empty="Anda belum menyerahkan materi." columns={[{ head: "Materi", cell: open }, { head: "Kepemilikan", cell: (r) => optionLabel(own, r.ownership) }, { head: "Hak penggunaan", cell: (r) => r.usageRights }, { head: "Status", cell: (r) => <Badge value={r.status} /> }, { head: "", cell: (r) => (r.status === "submitted" ? <ConfirmAction action={removeItem} fields={{ id: r.id, resource: "assets" }} trigger="Tarik" title="Tarik materi" text="Materi tidak lagi diproses." confirm="Tarik" /> : null) }]} /></Panel>
      <Panel title="Serahkan materi"><RecordForm fields={RESOURCES.assets!.fields.filter((f) => !f.staffOnly)} options={{}} record={null} defaults={{ ownerName: a.name, author: a.name }} action={saveItem} submit="Serahkan" extra={<><input type="hidden" name="resource" value="assets" /><input type="hidden" name="step" value="/portal/materi" /></>} /></Panel></>
  );
}
