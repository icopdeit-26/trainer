import { notFound } from "next/navigation";
import { RecordForm } from "@/components/record-form";
import { PageHead } from "@/components/ui";
import { asActor, requireTrainer } from "@/lib/auth";
import { STEPS } from "@/lib/onboarding";
import { getRecord, refOptions } from "@/lib/records";
import { RESOURCES } from "@/lib/resources";
import { saveItem } from "../../../actions";

export default async function ProfileItem({ params }: { params: Promise<{ step: string; id: string }> }) {
  const a = await requireTrainer(), { step, id } = await params, key = STEPS.find((s) => s.key === step)?.list;
  if (!key) notFound();
  const def = RESOURCES[key]!, fields = def.fields.filter((f) => !f.staffOnly);
  const { row, options } = await asActor(a, async (db) => { const o: Record<string, [string, string][]> = {}; for (const f of fields.filter((f) => f.type === "ref")) o[f.name] = await refOptions(db, f.ref!); return { row: id === "baru" ? null : await getRecord(db, a, key, id), options: o }; });
  if (id !== "baru" && !row) notFound();
  return <><PageHead title={`${row ? "Ubah" : "Tambah"} ${def.one}`} back={{ href: `/portal/profil/${step}`, label: def.title }} intro={row?.verificationStatus === "verified" ? "Mengubah data ini mengembalikan statusnya menjadi belum diverifikasi." : undefined} /><RecordForm fields={fields} options={options} record={row} action={saveItem} submit="Simpan" extra={<><input type="hidden" name="resource" value={key} /><input type="hidden" name="step" value={`/portal/profil/${step}`} />{row && <input type="hidden" name="id" value={row.id} />}</>} /></>;
}
