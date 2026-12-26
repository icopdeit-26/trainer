import { readFileSync } from "node:fs";
import path from "node:path";
import { desc, eq } from "drizzle-orm";
import { ActionForm, Submit } from "@/components/forms";
import { Area, Badge, Field, PageHead, Panel, Select, Table } from "@/components/ui";
import { trainerNda, trainerProfiles } from "@/db/schema";
import { asActor, can, requirePerm } from "@/lib/auth";
import { fmtDate, fmtDateTime } from "@/lib/labels";
import { refOptions } from "@/lib/records";
import { nda } from "../actions";

export default async function Nda() {
  const a = await requirePerm("contracts.read"), d = await asActor(a, async (db) => ({ rows: (await db.select({ n: trainerNda, name: trainerProfiles.fullName }).from(trainerNda).innerJoin(trainerProfiles, eq(trainerProfiles.id, trainerNda.trainerId)).orderBy(desc(trainerNda.createdAt)).limit(100)).map((r) => ({ ...r, id: r.n.id })), trainers: await refOptions(db, "trainers") }));
  const draft = readFileSync(path.join(process.cwd(), "assets/templates/nda.txt"), "utf8");
  return <><PageHead title="NDA" intro="Naskah yang dikirim terkunci dan sidiknya disimpan bersama jawaban trainer." /><Panel title="Daftar NDA" flush><Table rows={d.rows} empty="Belum ada NDA." columns={[{ head: "Trainer", cell: (r) => r.name }, { head: "Versi", cell: (r) => r.n.ndaVersion }, { head: "Status", cell: (r) => <Badge value={r.n.status} /> }, { head: "Dijawab", cell: (r) => fmtDateTime(r.n.respondedAt) }, { head: "Berlaku sampai", cell: (r) => fmtDate(r.n.validUntil) }]} /></Panel>
    {can(a, "contracts.write") && <Panel title="Kirim NDA" note="Naskah di bawah adalah templat awal yang harus ditinjau Legal sebelum dipakai."><ActionForm action={nda} className="grid gap-5"><div className="grid gap-5 md:grid-cols-3"><Select name="trainerId" label="Trainer" options={d.trainers} /><Field label="Versi naskah" name="ndaVersion" required /><Field label="Berlaku sampai" name="validUntil" type="date" /></div><Area label="Naskah" name="body" rows={16} defaultValue={draft} required /><div><Submit>Kirim ke trainer</Submit></div></ActionForm></Panel>}</>;
}
