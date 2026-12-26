import { asc, desc } from "drizzle-orm";
import { ConfirmAction } from "@/components/forms";
import { Badge, PageHead, Panel, Table } from "@/components/ui";
import { integrationConfigs, integrationEvents } from "@/db/schema";
import { asActor, can, requirePerm } from "@/lib/auth";
import { fmtDateTime } from "@/lib/labels";
import { toggleIntegration } from "../actions";

export default async function Integrations() {
  const a = await requirePerm("integrations.write", "audit.read"), d = await asActor(a, async (db) => ({ rows: (await db.select().from(integrationConfigs).orderBy(asc(integrationConfigs.name))).map((r) => ({ ...r, id: r.code })), ev: await db.select().from(integrationEvents).orderBy(desc(integrationEvents.createdAt)).limit(50) }));
  return <><PageHead title="Integrasi" intro={<>Semua sambungan mati sampai dinyalakan di sini. Tidak ada akses database lintas aplikasi. <a className="font-semibold text-royal underline" href="/api/v1/openapi.json">Spesifikasi API</a></>} />
    <Panel title="Sistem terhubung" flush><Table rows={d.rows} empty="" columns={[{ head: "Sistem", cell: (r) => <strong>{r.name}</strong> }, { head: "Kegunaan", cell: (r) => <>{r.description}<span className="block text-sm text-muted">{r.dataOwner}</span></> }, { head: "Status", cell: (r) => <Badge value={r.enabled ? "active" : "inactive"} /> }, { head: "", cell: (r) => (can(a, "integrations.write") ? <ConfirmAction action={toggleIntegration} fields={{ code: r.code, enabled: r.enabled ? "off" : "on" }} trigger={r.enabled ? "Matikan" : "Nyalakan"} title={`${r.enabled ? "Matikan" : "Nyalakan"} ${r.name}`} text={r.enabled ? "Permintaan dari sistem ini langsung ditolak." : "Pastikan sistem pengirim sudah diuji di staging dan persetujuan aktivasi sudah ada."} reason="Dasar perubahan" confirm={r.enabled ? "Matikan" : "Nyalakan"} /> : null) }]} /></Panel>
    <Panel title="Peristiwa terbaru" flush><Table rows={d.ev} empty="Belum ada peristiwa." columns={[{ head: "Sistem", cell: (r) => r.integration }, { head: "Jenis", cell: (r) => r.kind }, { head: "Kunci", cell: (r) => r.idempotencyKey }, { head: "Respons", cell: (r) => r.status }, { head: "Waktu", cell: (r) => fmtDateTime(r.createdAt) }]} /></Panel></>;
}
