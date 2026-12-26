import { desc, eq } from "drizzle-orm";
import Link from "next/link";
import { ConfirmAction } from "@/components/forms";
import { Badge, PageHead, Panel, Table } from "@/components/ui";
import { consentRecords, consentWithdrawals, proposalCvApprovals } from "@/db/schema";
import { asActor, requireTrainer } from "@/lib/auth";
import { fmtDate, fmtDateTime, label } from "@/lib/labels";
import { PURPOSES, type Purpose } from "@/lib/reference-data";
import { withdraw } from "../actions";

export default async function Consents() {
  const a = await requireTrainer(), d = await asActor(a, async (db) => ({ rows: (await db.select({ c: consentRecords, w: consentWithdrawals }).from(consentRecords).leftJoin(consentWithdrawals, eq(consentWithdrawals.consentId, consentRecords.id)).orderBy(desc(consentRecords.createdAt))).map((r) => ({ ...r, id: r.c.id })), asks: await db.select().from(proposalCvApprovals).where(eq(proposalCvApprovals.status, "requested")) }));
  const now = new Date(), state = (r: (typeof d.rows)[number]) => (r.w ? "withdrawn" : r.c.decision === "declined" ? "declined_self" : r.c.expiresAt && r.c.expiresAt < now ? "expired" : "granted");
  return (
    <><PageHead title="Persetujuan" intro="Setiap keputusan Anda tersimpan sebagai bukti yang tidak dapat diubah. Penarikan menghentikan penggunaan baru, tetapi tidak menghapus dokumen yang sudah diterima pihak lain."><Link className="btn btn-line btn-sm" href="/portal/profil/persetujuan">Atur persetujuan opsional</Link></PageHead>
      {d.asks.length > 0 && <Panel title="Menunggu keputusan Anda">{d.asks.map((q) => <div key={q.id} className="flex flex-wrap items-center justify-between gap-3 border-b border-line py-4 last:border-0"><span><span className="font-semibold">{q.purpose}</span><span className="block text-sm text-muted">Penerima: {q.recipient}</span></span><Link className="btn btn-primary btn-sm" href={`/portal/persetujuan/${q.id}`}>Periksa</Link></div>)}</Panel>}
      <Panel title="Register persetujuan" flush><Table rows={d.rows} empty="Belum ada catatan." columns={[{ head: "Nomor", cell: (r) => r.c.consentNo }, { head: "Tujuan", cell: (r) => <>{PURPOSES[r.c.purpose as Purpose].title}{r.c.recipient && <span className="block text-sm text-muted">{r.c.recipient}, {r.c.documentVersion}</span>}</> }, { head: "Dasar", cell: (r) => label(r.c.basis) }, { head: "Waktu", cell: (r) => fmtDateTime(r.c.createdAt) }, { head: "Berlaku sampai", cell: (r) => (r.c.expiresAt ? fmtDate(r.c.expiresAt) : "Sampai ditarik") }, { head: "Status", cell: (r) => (state(r) === "declined_self" ? "Tidak disetujui" : <Badge value={state(r)} />) },
        { head: "", cell: (r) => (state(r) === "granted" && r.c.basis === "consent" ? <ConfirmAction action={withdraw} fields={{ id: r.c.id }} trigger="Tarik" title="Tarik persetujuan" text="Penggunaan baru langsung berhenti. Dokumen yang sudah diterima pihak lain tidak terhapus otomatis, dan pemrosesan sah sebelumnya tidak batal. Tim privasi akan meninjau penggunaan sebelumnya." confirm="Tarik persetujuan" /> : null) }]} /></Panel></>
  );
}
