import { and, asc, count, desc, eq, ilike, isNull, or, sql } from "drizzle-orm";
import Link from "next/link";
import { Badge, Filters, PageHead, PAGE_SIZE, Pager, Panel, Select, Table } from "@/components/ui";
import { trainerProfiles } from "@/db/schema";
import { asActor, requirePerm } from "@/lib/auth";
import { label, today } from "@/lib/labels";
import { filterOptions } from "@/lib/metrics";
import { isId, refOptions } from "@/lib/records";

const STATUS = ["onboarding", "submitted", "under_review", "revision_required", "active", "inactive", "rejected"];
type Q = Record<"q" | "status" | "kompetensi" | "industri" | "kota" | "sertifikasi" | "hal", string | undefined>;
export default async function Trainers({ searchParams }: { searchParams: Promise<Q> }) {
  const a = await requirePerm("trainers.read"), sp = await searchParams, page = Math.max(1, Number(sp.hal) || 1);
  const d = await asActor(a, async (db) => {
    const like = `%${(sp.q ?? "").replace(/[%_\\]/g, "\\$&")}%`, t = trainerProfiles;
    const where = and(isNull(t.deletedAt), sp.status && STATUS.includes(sp.status) ? eq(t.status, sp.status) : undefined, sp.kota ? eq(t.city, sp.kota) : undefined, sp.industri ? sql`${sp.industri} = any(${t.industries})` : undefined, sp.q ? or(ilike(t.fullName, like), ilike(t.trainerNo, like), ilike(t.headline, like)) : undefined, isId(sp.kompetensi ?? "") ? sql`exists (select 1 from trainer_competencies c where c.trainer_id = ${t.id} and c.competency_id = ${sp.kompetensi}::uuid and c.deleted_at is null)` : undefined, sp.sertifikasi ? sql`exists (select 1 from trainer_certifications c where c.trainer_id = ${t.id} and c.deleted_at is null and c.valid_until between ${today()}::date and ${today()}::date + 90)` : undefined);
    return { rows: await db.select().from(t).where(where).orderBy(desc(sql`${t.status} in ('submitted','under_review')`), asc(t.fullName)).limit(PAGE_SIZE).offset((page - 1) * PAGE_SIZE), total: (await db.select({ n: count() }).from(t).where(where))[0]!.n, comps: await refOptions(db, "competencies"), o: await filterOptions(db) };
  });
  const { hal: _hal, ...keep } = sp; void _hal;
  return (
    <><PageHead title="Direktori trainer" intro="Basis data internal. Tidak pernah ditampilkan ke publik."><a className="btn btn-line btn-sm" href="/api/export/trainer">Unduh CSV</a></PageHead>
      <Panel title="Pencarian" flush><Filters q={sp.q} placeholder="Nama, nomor, atau headline"><Select name="status" label="Status" value={sp.status} options={STATUS.map((x) => [x, label(x)])} blank="Semua" /><Select name="kompetensi" label="Kompetensi" value={sp.kompetensi} options={d.comps} blank="Semua" /><Select name="industri" label="Industri" value={sp.industri} options={d.o.industries.map((x) => [x, x])} blank="Semua" /><Select name="kota" label="Kota" value={sp.kota} options={d.o.cities.map((x) => [x, x])} blank="Semua" /></Filters>
        <Table rows={d.rows} empty="Tidak ada trainer yang cocok." columns={[{ head: "Trainer", cell: (r) => <><Link className="font-semibold text-royal underline" href={`/app/trainer/${r.id}`}>{r.professionalName || r.fullName}</Link><span className="block text-sm text-muted">{r.headline ?? "Headline belum diisi"}</span></> }, { head: "Nomor", cell: (r) => r.trainerNo }, { head: "Domisili", cell: (r) => r.city ?? "–" }, { head: "Industri", cell: (r) => r.industries.slice(0, 3).join(", ") || "–" }, { head: "Lengkap", num: true, cell: (r) => `${r.completeness}%` }, { head: "Status", cell: (r) => <Badge value={r.status} /> }]} />
        <Pager page={page} total={d.total} params={keep} path="/app/trainer" /></Panel></>
  );
}
