import Link from "next/link";
import { ActionForm, Submit } from "@/components/forms";
import { Badge, PageHead, Panel, Select, Table } from "@/components/ui";
import { asActor, requireTrainer } from "@/lib/auth";
import { cvList } from "@/lib/cv";
import { CV_KINDS } from "@/lib/cv-content";
import { fmtDate, label } from "@/lib/labels";
import { newCv } from "../actions";

export default async function CvPage() {
  const a = await requireTrainer(), rows = await asActor(a, (db) => cvList(db, a.trainerId));
  return (
    <><PageHead title="CV saya" intro="CV disusun otomatis dari profil Anda. Setiap versi terkunci setelah Anda setujui." />
      <Panel title="Buat CV baru"><ActionForm action={newCv} className="grid items-end gap-4 md:grid-cols-[1fr_14rem_auto]"><Select name="kind" label="Jenis" options={CV_KINDS.filter((k) => k !== "proposal").map((k) => [k, label(k)])} value="standard" /><Select name="language" label="Bahasa" options={[["id", "Indonesia"], ["en", "Inggris"], ["bilingual", "Dwibahasa"]]} value="id" /><Submit>Buat CV</Submit></ActionForm></Panel>
      <Panel title="Riwayat versi" flush><Table rows={rows} empty="Belum ada CV." columns={[{ head: "Nomor", cell: (r) => <Link className="font-semibold text-royal underline" href={`/portal/cv/${r.id}`}>{r.cvNo}</Link> }, { head: "Jenis", cell: (r) => label(r.kind) }, { head: "Bahasa", cell: (r) => label(r.language) }, { head: "Status", cell: (r) => <Badge value={r.status} /> }, { head: "Diperbarui", cell: (r) => fmtDate(r.updatedAt) }]} /></Panel></>
  );
}
