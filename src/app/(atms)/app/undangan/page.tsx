import { and, count, desc, eq, ilike, isNull, or } from "drizzle-orm";
import Link from "next/link";
import { ActionForm, SelectAll, Submit } from "@/components/forms";
import { Area, Badge, Field, Filters, PageHead, PAGE_SIZE, Pager, Panel, Select, Table } from "@/components/ui";
import { trainerInvitations } from "@/db/schema";
import { asActor, can, requirePerm } from "@/lib/auth";
import { gates } from "@/lib/gates";
import { fmtDate, label } from "@/lib/labels";
import { refOptions } from "@/lib/records";
import { invite, inviteMany, sendInvite } from "../actions";

const STATUS = ["draft", "sent", "opened", "verified", "in_progress", "submitted", "under_review", "approved", "revision_required", "rejected", "expired", "revoked"];
export default async function Invitations({ searchParams }: { searchParams: Promise<{ q?: string; status?: string; hal?: string }> }) {
  const a = await requirePerm("invitations.read"), sp = await searchParams, page = Math.max(1, Number(sp.hal) || 1), write = can(a, "invitations.write");
  const d = await asActor(a, async (db) => {
    const like = `%${(sp.q ?? "").replace(/[%_\\]/g, "\\$&")}%`, where = and(isNull(trainerInvitations.deletedAt), sp.status && STATUS.includes(sp.status) ? eq(trainerInvitations.status, sp.status) : undefined, sp.q ? or(ilike(trainerInvitations.name, like), ilike(trainerInvitations.email, like), ilike(trainerInvitations.invitationNo, like), ilike(trainerInvitations.batchNo, like)) : undefined);
    return { rows: await db.select().from(trainerInvitations).where(where).orderBy(desc(trainerInvitations.createdAt)).limit(PAGE_SIZE).offset((page - 1) * PAGE_SIZE), total: (await db.select({ n: count() }).from(trainerInvitations).where(where))[0]!.n, comps: await refOptions(db, "competencies"), closed: (await gates(db)).filter((g) => g.blocks === "undangan" && !g.ok) };
  });
  return (
    <><PageHead title="Undangan" intro="Satu-satunya pintu masuk trainer. Setiap tautan bersifat pribadi, berbatas waktu, dan mati setelah dipakai." />
      {d.closed.length > 0 && <div className="notice notice-warn mb-7"><strong>Pengiriman undangan masih tertutup.</strong> Yang belum terpenuhi:<ul className="mt-1 list-disc pl-5">{d.closed.map((g) => <li key={g.code}>{g.label} ({g.owner})</li>)}</ul></div>}
      {write && <Panel title="Undang trainer"><ActionForm action={invite} clear className="grid gap-5 md:grid-cols-2"><Field label="Nama" name="name" required /><Field label="Email" name="email" type="email" /><Field label="Nomor WhatsApp" name="phone" inputMode="tel" /><Select name="competencyId" label="Keahlian awal" options={d.comps} blank="Belum ditentukan" /><Select name="channel" label="Kirim lewat" value="email" options={[["email", "Email"], ["whatsapp", "WhatsApp (dikirim manual)"], ["both", "Email dan WhatsApp"]]} /><Select name="language" label="Bahasa" value="id" options={[["id", "Indonesia"], ["en", "Inggris"]]} /><Field label="Catatan internal" name="note" /><label className="flex min-h-11 items-center gap-3 self-end"><input type="checkbox" name="force" />Tetap lanjutkan bila ada kemungkinan duplikat</label><div className="flex flex-wrap gap-3 md:col-span-2"><Submit name="mode" value="send" disabled={d.closed.length > 0}>Simpan dan kirim</Submit><Submit name="mode" value="draft" className="btn btn-line">Simpan draf</Submit></div></ActionForm>
        <details className="mt-7"><summary className="min-h-11 py-2 font-semibold text-royal">Undang banyak orang sekaligus</summary><ActionForm action={inviteMany} clear className="mt-3 grid gap-5"><p className="text-muted">Satu baris per orang: nama, email, WhatsApp, kode kompetensi. Maksimal 200 baris. Semua baris diperiksa sebelum disimpan.</p><Field label="Berkas CSV" name="file" type="file" accept=".csv,.txt" /><Area label="Atau tempel dari Excel" name="rows" rows={5} placeholder={"Rina Pratama, rina@contoh.id, 081234567890, ERM"} /><div className="grid gap-5 md:grid-cols-2"><Select name="channel" label="Kirim lewat" value="email" options={[["email", "Email"], ["whatsapp", "WhatsApp (dikirim manual)"], ["both", "Email dan WhatsApp"]]} /><Select name="language" label="Bahasa" value="id" options={[["id", "Indonesia"], ["en", "Inggris"]]} /></div><div><Submit>Buat draf undangan</Submit></div></ActionForm></details></Panel>}
      <Panel title="Daftar undangan" flush><Filters q={sp.q} placeholder="Nama, email, nomor, atau batch"><Select name="status" label="Status" value={sp.status} options={STATUS.map((x) => [x, label(x)])} blank="Semua" /></Filters>
        <Table rows={d.rows} empty="Belum ada undangan." columns={[...(write ? [{ head: "", cell: (r: (typeof d.rows)[number]) => ["draft", "expired"].includes(r.status) ? <input type="checkbox" name="ids" value={r.id} form="kirim" aria-label={`Pilih ${r.name}`} /> : null }] : []), { head: "Nomor", cell: (r) => <Link className="font-semibold text-royal underline" href={`/app/undangan/${r.id}`}>{r.invitationNo}</Link> }, { head: "Nama", cell: (r) => <>{r.name}<span className="block text-sm text-muted">{r.email ?? r.phone}</span></> }, { head: "Status", cell: (r) => <Badge value={r.status} /> }, { head: "Berlaku sampai", cell: (r) => fmtDate(r.expiresAt) }, { head: "Batch", cell: (r) => r.batchNo ?? "–" }]} />
        <Pager page={page} total={d.total} params={{ q: sp.q, status: sp.status }} path="/app/undangan" />
        {write && <ActionForm action={sendInvite} formId="kirim" label="Kirim undangan terpilih" className="mt-3 grid gap-3"><div className="flex flex-wrap items-center gap-4"><SelectAllRows /><Submit className="btn btn-line btn-sm" disabled={d.closed.length > 0}>Kirim yang dipilih</Submit></div></ActionForm>}</Panel></>
  );
}
const SelectAllRows = () => <SelectAll form="kirim" />;
