import { asc, eq, isNull, sql } from "drizzle-orm";
import Link from "next/link";
import { Badge, PageHead, Panel, Table } from "@/components/ui";
import { userRoles, users } from "@/db/schema";
import { asActor, can, requirePerm } from "@/lib/auth";
import { daysAgo, fmtDate, fmtDateTime } from "@/lib/labels";
import { ASSIGNABLE, PERMISSIONS, ROLES, type Permission, type RoleCode } from "@/lib/rbac";

export default async function Users() {
  const a = await requirePerm("users.write", "audit.read"), rows = await asActor(a, (db) => db.select({ id: users.id, name: users.name, email: users.email, status: users.status, trainerId: users.trainerId, mfa: users.mfaEnabledAt, last: users.lastLoginAt, reviewed: users.accessReviewedAt, roles: sql<string[]>`array_agg(${userRoles.roleCode})` }).from(users).leftJoin(userRoles, eq(userRoles.userId, users.id)).where(isNull(users.deletedAt)).groupBy(users.id).orderBy(asc(users.name)));
  const team = rows.filter((r) => !r.trainerId), stale = daysAgo(90), trainers = rows.length - team.length;
  return <><PageHead title="Pengguna dan peran" intro={`${team.length} akun staf dan ${trainers} akun trainer. Tinjau akses staf setiap 90 hari.`}><a className="btn btn-line btn-sm" href="/api/export/peran">Unduh matriks peran</a>{can(a, "users.write") && <Link className="btn btn-primary btn-sm" href="/app/pengguna/baru">Tambah staf</Link>}</PageHead>
    <Panel title="Akun staf" flush><Table rows={team} empty="Belum ada akun." columns={[{ head: "Nama", cell: (r) => <>{can(a, "users.write") ? <Link className="font-semibold text-royal underline" href={`/app/pengguna/${r.id}`}>{r.name}</Link> : r.name}<span className="block text-sm text-muted">{r.email}</span></> }, { head: "Peran", cell: (r) => r.roles.filter(Boolean).map((c) => ROLES[c as RoleCode]?.name).join(", ") }, { head: "Dua langkah", cell: (r) => (r.mfa ? "Aktif" : "Belum") }, { head: "Terakhir masuk", cell: (r) => fmtDateTime(r.last) }, { head: "Tinjauan akses", cell: (r) => <span className={!r.reviewed || r.reviewed < stale ? "text-warn" : ""}>{r.reviewed ? fmtDate(r.reviewed) : "Belum pernah"}</span> }, { head: "Status", cell: (r) => <Badge value={r.status} /> }]} /></Panel>
    <Panel title="Matriks peran">{ASSIGNABLE.map((c) => <details key={c} className="border-b border-line py-2 last:border-0"><summary className="min-h-11 py-2"><strong>{ROLES[c].name}</strong>. {ROLES[c].description}</summary><ul className="grid list-disc gap-1 pb-3 pl-5 text-sm md:grid-cols-2">{(ROLES[c].permissions as Permission[]).map((x) => <li key={x}>{PERMISSIONS[x]}</li>)}</ul></details>)}</Panel></>;
}
