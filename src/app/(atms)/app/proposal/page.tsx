import { and, count, desc, eq, ilike, isNull, or } from "drizzle-orm";
import Link from "next/link";
import { Badge, Filters, PageHead, PAGE_SIZE, Pager, Panel, Select, Table } from "@/components/ui";
import { proposalRecords } from "@/db/schema";
import { asActor, requirePerm } from "@/lib/auth";
import { fmtDate, label } from "@/lib/labels";

const STATUS = ["draft", "management_review", "approved", "finalized", "sent", "won", "lost", "cancelled"];
export default async function Proposals({ searchParams }: { searchParams: Promise<{ q?: string; status?: string; hal?: string }> }) {
  const a = await requirePerm("proposals.read"), sp = await searchParams, page = Math.max(1, Number(sp.hal) || 1);
  const d = await asActor(a, async (db) => { const like = `%${(sp.q ?? "").replace(/[%_\\]/g, "\\$&")}%`, w = and(isNull(proposalRecords.deletedAt), sp.status && STATUS.includes(sp.status) ? eq(proposalRecords.status, sp.status) : undefined, sp.q ? or(ilike(proposalRecords.title, like), ilike(proposalRecords.recipient, like), ilike(proposalRecords.proposalNo, like)) : undefined); return { rows: await db.select().from(proposalRecords).where(w).orderBy(desc(proposalRecords.createdAt)).limit(PAGE_SIZE).offset((page - 1) * PAGE_SIZE), total: (await db.select({ n: count() }).from(proposalRecords).where(w))[0]!.n }; });
  return <><PageHead title="Proposal" intro="Proposal dibuat dari halaman kebutuhan klien."><Link className="btn btn-primary btn-sm" href="/app/data/requirements">Buka kebutuhan klien</Link></PageHead><Panel title="Daftar proposal" flush><Filters q={sp.q} placeholder="Judul, klien, atau nomor"><Select name="status" label="Status" value={sp.status} options={STATUS.map((x) => [x, label(x)])} blank="Semua" /></Filters><Table rows={d.rows} empty="Belum ada proposal." columns={[{ head: "Nomor", cell: (r) => <Link className="font-semibold text-royal underline" href={`/app/proposal/${r.id}`}>{r.proposalNo}</Link> }, { head: "Judul", cell: (r) => r.title }, { head: "Penerima", cell: (r) => r.recipient }, { head: "Dibuat", cell: (r) => fmtDate(r.createdAt) }, { head: "Status", cell: (r) => <Badge value={r.status} /> }]} /><Pager page={page} total={d.total} params={{ q: sp.q, status: sp.status }} path="/app/proposal" /></Panel></>;
}
