import "server-only";
import { and, asc, count, desc, eq, getTableColumns, ilike, inArray, isNull, or, sql, type SQL } from "drizzle-orm";
import type { PgColumn, PgTable } from "drizzle-orm/pg-core";
import type { Db } from "@/db/client";
import { audit } from "./audit";
import { can, type Actor } from "./access";
import { storeUpload } from "./files";
import { UserError } from "./errors";
import { nextNumber } from "./numbering";
import { tidy } from "./tidy";
import { REF_ONLY, RESOURCES, type FieldDef, type ResourceDef } from "./resources";

export type Row = Record<string, unknown> & { id: string };
const column = (table: PgTable, name: string): PgColumn => {
  const c = (getTableColumns(table) as Record<string, PgColumn>)[name];
  if (!c) throw new Error(`Kolom ${name} tidak ada.`);
  return c;
};
export const visibleFields = (def: ResourceDef, actor: Actor) => def.fields.filter((f) => !f.restricted || can(actor, f.restricted));
const lookup = (key: string) => REF_ONLY[key] ?? RESOURCES[key]!;
export const isId = (v: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);

export async function listRecords(db: Db, actor: Actor, key: string, opts: { q?: string; page?: number; size?: number; where?: Record<string, string | undefined>; trainerId?: string }) {
  const def = RESOURCES[key]!;
  const t = def.table;
  const conditions: (SQL | undefined)[] = [isNull(column(t, "deletedAt"))];
  if (opts.q && def.search.length) conditions.push(or(...def.search.map((c) => ilike(column(t, c), `%${opts.q!.replace(/[%_\\]/g, "\\$&")}%`))));
  for (const [name, value] of Object.entries(opts.where ?? {})) {
    const field = def.fields.find((f) => f.name === name);
    if (value && field && (field.type !== "ref" || isId(value))) conditions.push(eq(column(t, name), value));
  }
  if (opts.trainerId) conditions.push(eq(column(t, "trainerId"), opts.trainerId));
  const where = and(...conditions);
  const size = opts.size ?? 25;
  const order = def.sort[1] === "asc" ? asc(column(t, def.sort[0])) : desc(column(t, def.sort[0]));
  const rows = (await db.select().from(t).where(where).orderBy(order, asc(column(t, "id"))).limit(size).offset(((opts.page ?? 1) - 1) * size)) as Row[];
  const [total] = await db.select({ n: count() }).from(t).where(where);
  return { rows: rows.map((r) => strip(r, def, actor)), total: total!.n };
}
/** Kolom terbatas dibuang di server, jadi tidak pernah sampai ke peramban. */
function strip(row: Row, def: ResourceDef, actor: Actor): Row {
  const hidden = def.fields.filter((f) => f.restricted && !can(actor, f.restricted));
  if (!hidden.length) return row;
  const copy = { ...row };
  for (const f of hidden) delete copy[f.name];
  return copy;
}
export async function getRecord(db: Db, actor: Actor, key: string, id: string): Promise<Row | null> {
  const def = RESOURCES[key]!;
  if (!isId(id)) return null;
  const [row] = (await db.select().from(def.table).where(and(eq(column(def.table, "id"), id), isNull(column(def.table, "deletedAt"))))) as Row[];
  return row ? strip(row, def, actor) : null;
}
export async function refLabels(db: Db, def: ResourceDef, rows: Row[], fields: FieldDef[]) {
  const out: Record<string, string> = {};
  for (const f of fields.filter((x) => x.type === "ref")) {
    const ids = [...new Set(rows.map((r) => r[f.name]).filter((v): v is string => typeof v === "string"))];
    if (!ids.length) continue;
    const target = lookup(f.ref!);
    const found = await db.select({ id: column(target.table, "id"), label: column(target.table, target.labelField) }).from(target.table).where(inArray(column(target.table, "id"), ids));
    for (const r of found) out[r.id as string] = String(r.label);
  }
  return out;
}
export async function refOptions(db: Db, key: string): Promise<[string, string][]> {
  const t = lookup(key);
  const cols = getTableColumns(t.table) as Record<string, PgColumn>;
  const filters: (SQL | undefined)[] = [isNull(column(t.table, "deletedAt"))];
  if (key === "competencies") filters.push(eq(column(t.table, "status"), "active"));
  const codeField = REF_ONLY[key]?.code, extra = codeField ? cols[codeField] : undefined;
  const rows = await db.select({ id: column(t.table, "id"), label: column(t.table, t.labelField), ...(extra ? { code: extra } : {}) }).from(t.table).where(and(...filters)).orderBy(asc(column(t.table, t.labelField))).limit(1000);
  return rows.map((r) => [r.id as string, "code" in r && r.code ? `${String(r.label)} (${String(r.code)})` : String(r.label)]);
}

export async function readValue(db: Db, actor: Actor, f: FieldDef, form: FormData, trainerId: string | null = null): Promise<unknown> {
  if (f.type === "boolean") return form.get(f.name) === "on";
  if (f.type === "multi") { const picked = form.getAll(f.name).map(String); if (picked.some((v) => !f.options!.includes(v))) throw new UserError(`Pilihan ${f.label.toLowerCase()} tidak dikenal.`); return picked; }
  if (f.type === "tags") return [...new Set(String(form.get(f.name) ?? "").split(",").map((v) => v.trim().slice(0, 60)).filter(Boolean))].slice(0, 20);
  if (f.type === "file") {
    const upload = form.get(f.name);
    return upload instanceof File && upload.size > 0 ? storeUpload(db, actor, upload, f.fileClass ?? "professional", trainerId) : undefined;
  }
  const raw = tidy(form.get(f.name));
  if (!raw) {
    if (f.required) throw new UserError(`${f.label} wajib diisi.`);
    return f.initial !== undefined && ["number", "money"].includes(f.type) ? f.initial : null;
  }
  if (raw.length > (f.max && f.type === "text" ? f.max : f.type === "textarea" ? 20000 : 500)) throw new UserError(`${f.label} terlalu panjang.`);
  if (f.pattern && !f.pattern[0].test(raw)) throw new UserError(f.pattern[1]);
  switch (f.type) {
    case "number": case "money": {
      const n = Number(f.type === "money" ? raw.replace(/\D/g, "") : raw.replace(",", "."));
      if (!Number.isFinite(n) || (f.min !== undefined && n < f.min) || (f.max !== undefined && n > f.max)) throw new UserError(`${f.label} harus berupa angka${f.min !== undefined ? ` minimal ${f.min}` : ""}${f.max !== undefined ? ` dan maksimal ${f.max}` : ""}.`);
      return n;
    }
    case "date": if (!/^\d{4}-\d{2}-\d{2}$/.test(raw) || Number.isNaN(Date.parse(raw))) throw new UserError(`${f.label} bukan tanggal yang valid.`); return raw;
    case "level": if (!/^[1-5]$/.test(raw)) throw new UserError(`Pilih ${f.label.toLowerCase()}.`); return Number(raw);
    case "select": if (!f.options!.includes(raw)) throw new UserError(`Pilihan ${f.label.toLowerCase()} tidak dikenal.`); return raw;
    case "ref": if (!isId(raw)) throw new UserError(`${f.label} tidak valid.`); return raw;
    case "email": if (!/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(raw)) throw new UserError(`${f.label} tidak valid.`); return raw.toLowerCase();
    case "url": if (!/^https:\/\//.test(raw) || !URL.canParse(raw)) throw new UserError(`${f.label} harus berupa alamat https.`); return raw;
    default: return raw;
  }
}
export async function saveRecord(db: Db, actor: Actor, key: string, id: string | null, form: FormData, extra: Record<string, unknown> = {}, verify?: (values: Record<string, unknown>) => Promise<void>): Promise<string> {
  const def = RESOURCES[key]!;
  const values: Record<string, unknown> = {};
  const trainerId = (extra.trainerId as string | undefined) ?? (isId(String(form.get("trainerId") ?? "")) ? String(form.get("trainerId")) : null);
  for (const f of visibleFields(def, actor)) {
    if (f.staffOnly && (actor.scope === "trainer" || def.own)) continue;
    const v = await readValue(db, actor, f, form, trainerId);
    if (v !== undefined) values[f.name] = v;
  }
  const problem = def.check?.(Object.fromEntries(Object.entries(values).map(([k, v]) => [k, v instanceof Date ? v.toISOString() : v])));
  if (problem) throw new UserError(problem);
  await verify?.(values);
  const t = def.table;
  if (!id) {
    if (def.number) values[def.number[0]] = await nextNumber(db, def.number[1]);
    const [row] = (await db.insert(t).values({ ...values, ...extra, createdBy: actor.userId } as never).returning()) as Row[];
    await audit(db, actor, `${key}.create`, key, row!.id, { label: String(row![def.labelField] ?? "").slice(0, 120) });
    return row!.id;
  }
  const version = Number(form.get("version"));
  const before = await getRecord(db, actor, key, id);
  if (!before) throw new UserError("Data tidak ditemukan.");
  if (def.lockedStatuses?.includes(String(before.status))) throw new UserError("Data ini sudah terkunci dan tidak dapat diubah.");
  const updated = await db.update(t).set({ ...values, ...extra, version: sql`${column(t, "version")} + 1`, updatedAt: new Date() } as never).where(and(eq(column(t, "id"), id), eq(column(t, "version"), version), isNull(column(t, "deletedAt")))).returning({ id: column(t, "id") });
  if (!updated.length) throw new UserError("Data ini baru saja diubah orang lain. Muat ulang halaman sebelum menyimpan.");
  const norm = (v: unknown) => (v instanceof Date ? v.toISOString() : v ?? null);
  await audit(db, actor, `${key}.update`, key, id, { changed: Object.keys(values).filter((k) => norm(values[k]) !== norm(before[k])) });
  return id;
}
export async function archiveRecord(db: Db, actor: Actor, key: string, id: string) {
  const def = RESOURCES[key]!;
  if (def.noArchive) throw new UserError("Data ini tidak dapat diarsipkan.");
  const t = def.table;
  const row = await getRecord(db, actor, key, id);
  if (row && def.lockedStatuses?.includes(String(row.status))) throw new UserError("Data ini sudah terkunci dan tidak dapat diarsipkan.");
  const done = await db.update(t).set({ deletedAt: new Date(), version: sql`${column(t, "version")} + 1` } as never).where(and(eq(column(t, "id"), id), isNull(column(t, "deletedAt")))).returning({ id: column(t, "id") });
  if (!done.length) throw new UserError("Data tidak ditemukan.");
  await audit(db, actor, `${key}.archive`, key, id);
}
