import { asc, desc, eq, isNull } from "drizzle-orm";
import { auditLogs, consentRecords, consentWithdrawals, trainerProfiles } from "@/db/schema";
import { audit } from "@/lib/audit";
import { asActor } from "@/lib/auth";
import { apiActor, deny, fileResponse } from "@/lib/http";
import { label, levelName, today } from "@/lib/labels";
import { ASSIGNABLE, PERMISSIONS, ROLES, type Permission } from "@/lib/rbac";
import { listRecords, refLabels, visibleFields } from "@/lib/records";
import { RESOURCES } from "@/lib/resources";

/** Sel yang diawali tanda rumus dinetralkan supaya tidak dijalankan Excel. */
const cell = (v: unknown) => { let s = v === null || v === undefined ? "" : v instanceof Date ? v.toISOString() : Array.isArray(v) ? v.join("; ") : typeof v === "object" ? JSON.stringify(v) : String(v); if (/^[=+\-@\t\r]/.test(s) && !/^-?\d+(\.\d+)?$/.test(s)) s = `'${s}`; return /[",;\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
const csv = (rows: unknown[][]) => Buffer.from(`\uFEFF${rows.map((r) => r.map(cell).join(",")).join("\r\n")}`);
export async function GET(_: Request, { params }: { params: Promise<{ kind: string }> }) {
  const { kind } = await params, def = RESOURCES[kind], need: Permission[] | null = kind === "trainer" ? ["trainers.read"] : kind === "audit" ? ["audit.read"] : kind === "persetujuan" ? ["consents.read", "privacy.read"] : kind === "peran" ? ["users.write", "audit.read"] : def && !def.noNav ? [def.read] : null;
  if (!need) return deny();
  const actor = await apiActor(...need);
  if (actor instanceof Response) return actor;
  const rows = await asActor(actor, async (db): Promise<unknown[][]> => {
    await audit(db, actor, "export.csv", kind, null);
    if (kind === "peran") return [["Izin", ...ASSIGNABLE.map((r) => ROLES[r].name)], ...(Object.keys(PERMISSIONS) as Permission[]).map((p) => [PERMISSIONS[p], ...ASSIGNABLE.map((r) => ((ROLES[r].permissions as Permission[]).includes(p) ? "Ya" : ""))])];
    if (kind === "audit") return [["No", "Waktu", "Pelaku", "Tindakan", "Data", "Id", "Rincian", "Hash"], ...(await db.select().from(auditLogs).orderBy(desc(auditLogs.seq)).limit(20_000)).map((r) => [r.seq, r.at, r.actorLabel, r.action, r.entity, r.entityId, r.detail, r.hash])];
    if (kind === "persetujuan") return [["Nomor", "Trainer", "Tujuan", "Dasar", "Keputusan", "Penerima", "Versi dokumen", "Waktu", "Berlaku sampai", "Ditarik"], ...(await db.select({ c: consentRecords, no: trainerProfiles.trainerNo, w: consentWithdrawals.createdAt }).from(consentRecords).innerJoin(trainerProfiles, eq(trainerProfiles.id, consentRecords.trainerId)).leftJoin(consentWithdrawals, eq(consentWithdrawals.consentId, consentRecords.id)).orderBy(asc(consentRecords.consentNo))).map((r) => [r.c.consentNo, r.no, r.c.purpose, r.c.basis, r.c.decision, r.c.recipient, r.c.documentVersion, r.c.createdAt, r.c.expiresAt, r.w])];
    if (kind === "trainer") return [["Nomor", "Nama", "Status", "Headline", "Kota", "Industri", "Metode", "Layanan", "Kelengkapan"], ...(await db.select().from(trainerProfiles).where(isNull(trainerProfiles.deletedAt)).orderBy(asc(trainerProfiles.trainerNo))).map((r) => [r.trainerNo, r.fullName, label(r.status), r.headline, r.city, r.industries, r.deliveryModes.map(label), r.serviceTypes.map(label), r.completeness])];
    const f = visibleFields(def!, actor).filter((x) => x.type !== "file"), r = await listRecords(db, actor, kind, { size: 10_000 }), refs = await refLabels(db, def!, r.rows, f);
    return [[...(def!.number ? ["Nomor"] : []), ...f.map((x) => x.label), ...(def!.actions && !f.some((x) => x.name === "status") ? ["Status"] : [])], ...r.rows.map((x) => [...(def!.number ? [x[def!.number[0]]] : []), ...f.map((k) => (k.type === "ref" ? refs[String(x[k.name])] : k.type === "select" ? label(x[k.name] as string) : k.type === "level" ? levelName(Number(x[k.name])) : x[k.name])), ...(def!.actions && !f.some((k) => k.name === "status") ? [label(String(x.status))] : [])])];
  });
  return fileResponse(csv(rows), `${kind}-${today()}.csv`, "text/csv; charset=utf-8");
}
