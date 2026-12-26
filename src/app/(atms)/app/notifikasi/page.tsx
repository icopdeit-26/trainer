import { and, asc, count, desc, eq } from "drizzle-orm";
import Link from "next/link";
import { ActionForm, Submit } from "@/components/forms";
import { Area, Badge, Field, Filters, PageHead, PAGE_SIZE, Pager, Panel, Select, Table } from "@/components/ui";
import { notificationLogs, notificationTemplates } from "@/db/schema";
import { asActor, can, requirePerm } from "@/lib/auth";
import { unsealJson } from "@/lib/crypto";
import { env } from "@/lib/env";
import { fmtDateTime, label } from "@/lib/labels";
import { markManual, saveTemplate } from "../actions";

const STATUS = ["queued", "held", "manual", "sent", "failed", "dead"], hide = (v: string) => (v.includes("@") ? v.replace(/^(.).*(@.*)$/, "$1•••$2") : `${v.slice(0, 4)}•••${v.slice(-3)}`);
export default async function Notifications({ searchParams }: { searchParams: Promise<{ status?: string; hal?: string; template?: string }> }) {
  const a = await requirePerm("notifications.read"), sp = await searchParams, page = Math.max(1, Number(sp.hal) || 1), write = can(a, "notifications.write");
  const d = await asActor(a, async (db) => { const w = sp.status && STATUS.includes(sp.status) ? eq(notificationLogs.status, sp.status) : undefined; return { rows: await db.select().from(notificationLogs).where(w).orderBy(desc(notificationLogs.createdAt)).limit(PAGE_SIZE).offset((page - 1) * PAGE_SIZE), total: (await db.select({ n: count() }).from(notificationLogs).where(w))[0]!.n, manual: write ? await db.select().from(notificationLogs).where(and(eq(notificationLogs.status, "manual"))).orderBy(asc(notificationLogs.createdAt)).limit(30) : [], templates: await db.select().from(notificationTemplates).orderBy(asc(notificationTemplates.code), asc(notificationTemplates.language)) }; });
  const t = d.templates.find((x) => x.id === sp.template);
  return (
    <><PageHead title="Notifikasi" intro="Pesan WhatsApp dikirim manual lewat akun resmi RTI Institute sampai WhatsApp Business Platform tersambung." />
      {!env.smtp() && <p className="notice notice-warn mb-7">SMTP belum terhubung. Email ditahan di antrean dan tidak hilang.</p>}
      {write && d.manual.length > 0 && <Panel title="WhatsApp yang perlu dikirim">{d.manual.map((m) => { const body = unsealJson<string>(m.sealedBody, `notification:${m.id}`); return <div key={m.id} className="border-b border-line py-4 last:border-0"><p className="font-semibold">{m.subject}</p><p className="mt-1 whitespace-pre-line text-[0.95rem] [overflow-wrap:anywhere]">{body}</p><div className="mt-3 flex flex-wrap gap-3"><a className="btn btn-primary btn-sm" rel="noreferrer" target="_blank" href={`https://wa.me/${m.recipient}?text=${encodeURIComponent(body)}`}>Buka WhatsApp</a><ActionForm action={markManual}><input type="hidden" name="id" value={m.id} /><Submit className="btn btn-line btn-sm">Tandai terkirim</Submit></ActionForm></div></div>; })}</Panel>}
      <Panel title="Log kiriman" flush><Filters placeholder=""><Select name="status" label="Status" value={sp.status} options={STATUS.map((x) => [x, label(x)])} blank="Semua" /></Filters><Table rows={d.rows} empty="Belum ada kiriman." columns={[{ head: "Pesan", cell: (r) => r.subject }, { head: "Jalur", cell: (r) => label(r.channel) }, { head: "Penerima", cell: (r) => hide(r.recipient) }, { head: "Kategori", cell: (r) => label(r.category) }, { head: "Dibuat", cell: (r) => fmtDateTime(r.createdAt) }, { head: "Status", cell: (r) => <><Badge value={r.status} />{r.error && <span className="block text-sm text-muted">{r.error}</span>}</> }]} /><Pager page={page} total={d.total} params={{ status: sp.status }} path="/app/notifikasi" /></Panel>
      <Panel title="Template pesan" note="Penanda seperti {{nama}} diisi otomatis. Jangan menulis data sensitif pada pesan WhatsApp."><nav aria-label="Pilih template" className="flex flex-wrap gap-x-4 gap-y-1">{d.templates.map((x) => <Link key={x.id} href={`/app/notifikasi?template=${x.id}`} aria-current={x.id === t?.id ? "page" : undefined} className={`py-1.5 text-sm ${x.id === t?.id ? "font-semibold" : "text-royal underline"}`}>{x.code} ({x.language})</Link>)}</nav>
        {t && <ActionForm action={saveTemplate} className="mt-5 grid gap-5" key={t.id}><input type="hidden" name="id" value={t.id} /><Field label="Subjek email" name="subject" defaultValue={t.subject} required readOnly={!write} /><Area label="Isi email" name="body" rows={10} defaultValue={t.body} required readOnly={!write} /><Area label="Pesan WhatsApp" name="whatsapp" rows={3} defaultValue={t.whatsapp} required readOnly={!write} /><label className="flex items-center gap-3"><input type="checkbox" name="active" defaultChecked={t.active} disabled={!write} />Aktif</label>{write && <div><Submit>Simpan template</Submit></div>}</ActionForm>}</Panel></>
  );
}
