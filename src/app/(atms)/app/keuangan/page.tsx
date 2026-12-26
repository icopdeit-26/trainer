import { desc, eq } from "drizzle-orm";
import Link from "next/link";
import { ActionForm, ConfirmAction, Submit } from "@/components/forms";
import { Badge, Facts, Field, PageHead, Panel, Table } from "@/components/ui";
import { trainerAdministrative, trainerAssignments, trainerInvoices, trainerPayments, trainerProfiles } from "@/db/schema";
import { asActor, can, requirePerm } from "@/lib/auth";
import { fileLink } from "@/lib/files";
import { fmtDate, fmtMoney, today } from "@/lib/labels";
import { decideInvoice, pay, verifyInvoice } from "../actions";

export default async function Finance() {
  const a = await requirePerm("invoices.read"), d = await asActor(a, async (db) => ({ rows: await db.select({ i: trainerInvoices, name: trainerProfiles.fullName, no: trainerAssignments.assignmentNo, title: trainerAssignments.title }).from(trainerInvoices).innerJoin(trainerProfiles, eq(trainerProfiles.id, trainerInvoices.trainerId)).innerJoin(trainerAssignments, eq(trainerAssignments.id, trainerInvoices.assignmentId)).orderBy(desc(trainerInvoices.createdAt)).limit(200), paid: new Map((await db.select().from(trainerPayments)).map((p) => [p.invoiceId, p])), admin: (await db.select({ d: trainerAdministrative, name: trainerProfiles.fullName }).from(trainerAdministrative).innerJoin(trainerProfiles, eq(trainerProfiles.id, trainerAdministrative.trainerId))).map((x) => ({ ...x, id: x.d.trainerId })) }));
  const open = d.rows.filter((r) => ["submitted", "verified", "approved"].includes(r.i.status)), done = d.rows.filter((r) => !open.includes(r)).map((r) => ({ ...r, id: r.i.id }));
  return (
    <><PageHead title="Tagihan dan pembayaran" intro="Finance memverifikasi, Management menyetujui, Finance mencatat pembayaran. Sistem tidak memindahkan uang." />
      <Panel title="Perlu diproses">{open.length ? open.map(({ i, name, no, title }) => <div key={i.id} className="border-b border-line py-6 last:border-0"><div className="mb-3 flex flex-wrap justify-between gap-3"><h3 className="text-xl">{name}</h3><span>{i.invoiceNo} <Badge value={i.status} /></span></div>
        <Facts items={[["Penugasan", `${no}, ${title}`], ["Nomor dari trainer", i.trainerReference], ["Honorarium", fmtMoney(i.gross)], ["Penggantian biaya", fmtMoney(i.reimbursement)], ["Pajak dipotong", fmtMoney(i.taxWithheld)], ["Dibayarkan", fmtMoney(i.net)], ["Dasar pajak", i.taxNote], ["Lampiran", i.fileId ? <a key="f" className="text-royal underline" href={fileLink(i.fileId, a.userId)}>Buka</a> : null]]} />
        <div className="mt-5 flex flex-wrap items-end gap-3">
          {i.status === "submitted" && can(a, "invoices.verify") && <ActionForm action={verifyInvoice} className="grid items-end gap-3 md:grid-cols-[12rem_18rem_auto]" label={`Verifikasi ${i.invoiceNo}`}><input type="hidden" name="id" value={i.id} /><Field label="Pajak dipotong (Rp)" name="tax" inputMode="numeric" required /><Field label="Dasar perhitungan" name="taxNote" required /><Submit>Verifikasi</Submit></ActionForm>}
          {i.status === "verified" && can(a, "invoices.approve") && <ActionForm action={decideInvoice}><input type="hidden" name="id" value={i.id} /><input type="hidden" name="decision" value="approve" /><Submit>Setujui {fmtMoney(i.net)}</Submit></ActionForm>}
          {i.status === "approved" && can(a, "payments.record") && <ActionForm action={pay} className="grid items-end gap-3 md:grid-cols-[12rem_14rem_auto]" label={`Catat pembayaran ${i.invoiceNo}`}><input type="hidden" name="id" value={i.id} /><Field label="Tanggal transfer" name="paidOn" type="date" defaultValue={today()} required /><Field label="Nomor referensi" name="reference" required /><Submit>Catat pembayaran</Submit></ActionForm>}
          {["submitted", "verified"].includes(i.status) && (i.status === "submitted" ? can(a, "invoices.verify") : can(a, "invoices.approve")) && <ConfirmAction action={decideInvoice} fields={{ id: i.id, decision: "reject" }} trigger="Tolak" className="btn btn-bad" title="Tolak tagihan" text="Trainer dapat mengajukan tagihan baru." reason="Alasan" confirm="Tolak tagihan" />}
        </div></div>) : <p className="py-3 text-muted">Tidak ada tagihan yang menunggu.</p>}</Panel>
      {can(a, "admin_data.read") && <Panel title="Data pembayaran trainer" note="Setiap pembukaan data tercatat pada jejak audit." flush><Table rows={d.admin} empty="Belum ada data." columns={[{ head: "Trainer", cell: (r) => <Link className="font-semibold text-royal underline" href={`/app/keuangan/${r.id}`} prefetch={false}>{r.name}</Link> }, { head: "Rekening", cell: (r) => r.d.accountHint }, { head: "Status", cell: (r) => <Badge value={r.d.status} /> }]} /></Panel>}
      <Panel title="Riwayat" flush><Table rows={done} empty="Belum ada riwayat." columns={[{ head: "Nomor", cell: (r) => r.i.invoiceNo }, { head: "Trainer", cell: (r) => r.name }, { head: "Dibayarkan", num: true, cell: (r) => fmtMoney(r.i.net) }, { head: "Tanggal", cell: (r) => fmtDate(d.paid.get(r.id)?.paidOn) }, { head: "Status", cell: (r) => <Badge value={r.i.status} /> }]} /></Panel></>
  );
}
