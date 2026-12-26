import { desc } from "drizzle-orm";
import Link from "next/link";
import { ActionForm, Submit } from "@/components/forms";
import { Area, Badge, Field, PageHead, Panel, Select, Table } from "@/components/ui";
import { securityEvents, securityIncidents } from "@/db/schema";
import { asActor, can, requirePerm } from "@/lib/auth";
import { fmtDateTime, label } from "@/lib/labels";
import { newIncident } from "../actions";

const KIND: Record<string, string> = { login_failed: "Gagal masuk", account_locked: "Akun terkunci sementara", rate_limited: "Batas permintaan tercapai", mfa_failed: "Kode verifikasi salah", recovery_code_used: "Kode pemulihan dipakai" };
export default async function Incidents() {
  const a = await requirePerm("incidents.read"), d = await asActor(a, async (db) => ({ rows: await db.select().from(securityIncidents).orderBy(desc(securityIncidents.createdAt)).limit(100), ev: await db.select().from(securityEvents).orderBy(desc(securityEvents.createdAt)).limit(30) }));
  return <><PageHead title="Insiden" intro="Kegagalan pelindungan data pribadi harus diberitahukan tertulis paling lambat 3 x 24 jam sejak dipastikan." />
    <Panel title="Register insiden" flush><Table rows={d.rows} empty="Belum ada insiden." columns={[{ head: "Nomor", cell: (r) => <Link className="font-semibold text-royal underline" href={`/app/insiden/${r.id}`}>{r.incidentNo}</Link> }, { head: "Kejadian", cell: (r) => r.title }, { head: "Tingkat", cell: (r) => <Badge value={r.severity} /> }, { head: "Tahap", cell: (r) => (r.closedAt ? "Ditutup" : label(r.stage)) }, { head: "Batas pemberitahuan", cell: (r) => (r.notifyDueAt ? <span className={!r.authorityNotifiedAt && r.notifyDueAt < new Date() ? "font-semibold text-bad" : ""}>{fmtDateTime(r.notifyDueAt)}</span> : "–") }]} /></Panel>
    {can(a, "incidents.write") && <Panel title="Laporkan insiden"><ActionForm action={newIncident} className="grid gap-5 md:grid-cols-2"><Field label="Judul" name="title" required /><Select name="severity" label="Tingkat" value="medium" options={["low", "medium", "high", "critical"].map((x) => [x, label(x)])} /><Field label="Terdeteksi pada (WIB)" name="detectedAt" type="datetime-local" required /><label className="flex min-h-11 items-center gap-3 self-end"><input type="checkbox" name="personalData" />Melibatkan data pribadi</label><div className="md:col-span-2"><Area label="Uraian kejadian" name="description" rows={4} required /></div><div><Submit>Buka insiden</Submit></div></ActionForm></Panel>}
    <Panel title="Peristiwa keamanan terbaru" flush><Table rows={d.ev} empty="Belum ada peristiwa." columns={[{ head: "Peristiwa", cell: (r) => KIND[r.kind] ?? r.kind }, { head: "Rincian", cell: (r) => r.detail ?? "–" }, { head: "Waktu", cell: (r) => fmtDateTime(r.createdAt) }]} /></Panel></>;
}
