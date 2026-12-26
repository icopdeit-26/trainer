import { notFound } from "next/navigation";
import { ActionForm, ConfirmAction, Submit } from "@/components/forms";
import { Cell } from "@/components/record-cell";
import { RecordForm } from "@/components/record-form";
import { Badge, Facts, PageHead, Panel } from "@/components/ui";
import { asActor, can, requirePerm } from "@/lib/auth";
import { fileLink } from "@/lib/files";
import { getRecord, refLabels, refOptions, visibleFields } from "@/lib/records";
import { RESOURCES } from "@/lib/resources";
import { archiveData, dataAction, saveData } from "../../../actions";

export default async function ResourceDetail({ params }: { params: Promise<{ resource: string; id: string }> }) {
  const { resource, id } = await params, def = RESOURCES[resource];
  if (!def || def.noNav) notFound();
  const isNew = id === "baru", a = await requirePerm(isNew ? def.write : def.read);
  if (isNew && def.own) notFound();
  const fields = visibleFields(def, a), d = await asActor(a, async (db) => { const row = isNew ? null : await getRecord(db, a, resource, id), options: Record<string, [string, string][]> = {}; for (const f of fields.filter((x) => x.type === "ref")) options[f.name] = await refOptions(db, f.ref!); return { row, options, refs: row ? await refLabels(db, def, [row], fields) : {} }; });
  if (!isNew && !d.row) notFound();
  const { row } = d, locked = Boolean(row && def.lockedStatuses?.includes(String(row.status))), edit = can(a, def.write) && !def.own && !locked, file = fields.find((f) => f.type === "file"), acts = row ? (def.actions ?? []).filter((x) => can(a, x.perm) && x.from.includes(String(row.status))) : [];
  return (
    <><PageHead title={row ? String(def.number ? row[def.number[0]] : row[def.labelField] ?? def.one).slice(0, 90) : `Tambah ${def.one}`} back={{ href: `/app/data/${resource}`, label: def.title }} intro={row?.status ? <Badge value={String(row.status)} /> : undefined}>
        {acts.map((x) => <ConfirmAction key={x.code} action={dataAction} fields={{ resource, id, code: x.code }} trigger={x.label} className={`btn btn-sm ${x.danger ? "btn-bad" : "btn-primary"}`} title={x.title} text={x.text} reason={x.reason} confirm={x.label} />)}</PageHead>
      {row && file && typeof row[file.name] === "string" && <p className="mb-6"><a className="font-semibold text-royal underline" href={fileLink(String(row[file.name]), a.userId)}>Buka berkas terlampir</a></p>}
      {row && !edit && <Panel title="Rincian"><Facts items={fields.map((f) => [f.label, f.type === "textarea" ? <span key={f.name} className="whitespace-pre-line">{String(row[f.name] ?? "–")}</span> : <Cell key={f.name} field={f} value={row[f.name]} refs={d.refs} />])} />{locked && <p className="notice mt-5">Data ini terkunci pada statusnya sekarang.</p>}</Panel>}
      {(isNew || edit) && <Panel title={row ? "Ubah data" : "Data baru"}><RecordForm fields={fields} options={d.options} record={row} action={saveData.bind(null, resource, row ? id : null)} submit="Simpan" /></Panel>}
      {row && edit && !def.noArchive && <ActionForm action={archiveData}><input type="hidden" name="resource" value={resource} /><input type="hidden" name="id" value={id} /><div><Submit className="btn btn-bad btn-sm">Arsipkan</Submit></div></ActionForm>}</>
  );
}
