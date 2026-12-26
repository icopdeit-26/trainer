import { desc, eq } from "drizzle-orm";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm, ConfirmAction, Submit } from "@/components/forms";
import { Badge, Facts, PageHead, Panel, Table } from "@/components/ui";
import { invitationEvents, notificationLogs, trainerInvitations } from "@/db/schema";
import { asActor, can, requirePerm } from "@/lib/auth";
import { uuidOr404 } from "@/lib/http";
import { fmtDateTime, label } from "@/lib/labels";
import { revokeInvite, sendInvite } from "../../actions";

const EVENTS: Record<string, string> = { created: "Dibuat", sent: "Dikirim", reminded: "Pengingat dikirim", code_requested: "Penerima meminta kode", verified: "Identitas terverifikasi", in_progress: "Mulai mengisi", submitted: "Profil dikirim", under_review: "Ditinjau", approved: "Disetujui", revision_required: "Diminta revisi", rejected: "Ditolak", expired: "Kedaluwarsa", revoked: "Dicabut" };
export default async function InvitationDetail({ params }: { params: Promise<{ id: string }> }) {
  const a = await requirePerm("invitations.read"), id = uuidOr404((await params).id);
  const d = await asActor(a, async (db) => { const [i] = await db.select().from(trainerInvitations).where(eq(trainerInvitations.id, id)); return { i, events: await db.select().from(invitationEvents).where(eq(invitationEvents.invitationId, id)).orderBy(desc(invitationEvents.createdAt)), manual: i?.phone ? await db.select({ id: notificationLogs.id }).from(notificationLogs).where(eq(notificationLogs.status, "manual")) : [] }; });
  if (!d.i) notFound();
  const i = d.i, live = ["draft", "sent", "opened", "expired"].includes(i.status);
  return (
    <><PageHead title={i.name} back={{ href: "/app/undangan", label: "Undangan" }} intro={<span className="inline-flex gap-3">{i.invitationNo} <Badge value={i.status} /></span>}>{live && can(a, "invitations.write") && <><ActionForm action={sendInvite}><input type="hidden" name="id" value={id} /><Submit>{i.sentAt ? "Kirim ulang dengan tautan baru" : "Kirim undangan"}</Submit></ActionForm><ConfirmAction action={revokeInvite} fields={{ id }} trigger="Cabut" className="btn btn-bad" title="Cabut undangan" text="Tautan yang sudah terkirim langsung tidak berlaku." confirm="Cabut undangan" /></>}</PageHead>
      <Panel title="Rincian"><Facts items={[["Email", i.email], ["WhatsApp", i.phone], ["Jalur", label(i.channel)], ["Berlaku sampai", fmtDateTime(i.expiresAt)], ["Dibuka penerima", fmtDateTime(i.openedAt)], ["Pengingat", `${i.remindersSent} kali`], ["Dasar verifikasi identitas", i.identityBasis === "email_undangan" ? "Kode ke email undangan" : i.identityBasis === "tautan_whatsapp" ? "Tautan WhatsApp dan kode ke email yang diisi penerima. Periksa identitasnya saat verifikasi." : null], ["Batch", i.batchNo], ["Catatan", i.note], ["Profil", i.trainerId && can(a, "trainers.read") ? <Link key="p" className="font-semibold text-royal underline" href={`/app/trainer/${i.trainerId}`}>Buka profil trainer</Link> : null]]} />{d.manual.length > 0 && can(a, "notifications.write") && <p className="notice notice-warn mt-5">Ada pesan WhatsApp yang menunggu dikirim manual. <Link className="font-semibold underline" href="/app/notifikasi?status=manual">Buka daftar kiriman manual</Link>.</p>}</Panel>
      <Panel title="Riwayat" flush><Table rows={d.events} empty="" columns={[{ head: "Peristiwa", cell: (r) => EVENTS[r.event] ?? r.event }, { head: "Jalur", cell: (r) => (r.channel ? label(r.channel) : "–") }, { head: "Waktu", cell: (r) => fmtDateTime(r.createdAt) }]} /></Panel></>
  );
}
