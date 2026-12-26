import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Cell } from "@/components/record-cell";
import { Filters, PageHead, Pager, Panel, Select, Table } from "@/components/ui";
import { asActor, can, requirePerm } from "@/lib/auth";
import { listRecords, refLabels, refOptions, visibleFields, type Row } from "@/lib/records";
import { optionLabel, RESOURCES } from "@/lib/resources";

export async function generateMetadata({ params }: { params: Promise<{ resource: string }> }): Promise<Metadata> { return { title: RESOURCES[(await params).resource]?.title }; }
export default async function ResourceList({ params, searchParams }: { params: Promise<{ resource: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const { resource } = await params, def = RESOURCES[resource];
  if (!def || def.noNav) notFound();
  const a = await requirePerm(def.read), sp = await searchParams, page = Math.max(1, Number(sp.hal) || 1), fields = visibleFields(def, a), shown = [...(def.number ? [{ name: def.number[0], label: "Nomor", type: "text" as const }] : []), ...fields.filter((f) => f.list).slice(0, 6)], filters = fields.filter((f) => f.filter);
  const auto = def.actions && !fields.some((f) => f.name === "status") ? [{ name: "status", label: "Status", type: "select" as const, options: [] }] : [];
  const d = await asActor(a, async (db) => { const r = await listRecords(db, a, resource, { q: sp.q, page, where: Object.fromEntries(filters.map((f) => [f.name, sp[f.name]])) }), options: Record<string, [string, string][]> = {}; for (const f of filters.filter((x) => x.type === "ref")) options[f.name] = await refOptions(db, f.ref!); return { ...r, refs: await refLabels(db, def, r.rows, fields), options }; });
  const base = def.detailPath ?? `/app/data/${resource}`, cols = [...shown, ...auto];
  return (
    <><PageHead title={def.title} intro={def.intro}><a className="btn btn-line btn-sm" href={`/api/export/${resource}`}>Unduh CSV</a>{can(a, def.write) && !def.own && <Link className="btn btn-primary btn-sm" href={`/app/data/${resource}/baru`}>Tambah {def.one}</Link>}</PageHead>
      <Panel title="Daftar" flush>{(def.search.length > 0 || filters.length > 0) && <Filters q={sp.q} placeholder={def.search.length ? "Kata kunci" : ""}>{filters.map((f) => <Select key={f.name} name={f.name} label={f.label} value={sp[f.name]} blank="Semua" options={f.type === "ref" ? d.options[f.name]! : f.options!.map((o) => [o, optionLabel(f, o)])} />)}</Filters>}
        <Table rows={d.rows} empty={`Belum ada ${def.one}.`} columns={cols.map((f, i) => ({ head: f.label, num: f.type === "money", cell: (r) => (i === 0 ? <Link className="font-semibold text-royal underline" href={`${base}/${r.id}`}><Cell field={f} value={(r as Row)[f.name]} refs={d.refs} /></Link> : <Cell field={f} value={(r as Row)[f.name]} refs={d.refs} />) }))} />
        <Pager page={page} total={d.total} params={sp} path={`/app/data/${resource}`} /></Panel></>
  );
}
