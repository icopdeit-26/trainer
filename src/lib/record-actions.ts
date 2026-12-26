import "server-only";
import { and, eq, inArray } from "drizzle-orm";
import { getTableColumns } from "drizzle-orm";
import type { PgColumn } from "drizzle-orm/pg-core";
import type { Db } from "@/db/client";
import { privacyNotices, trainerContracts, trainerProfiles } from "@/db/schema";
import { audit } from "./audit";
import { can, type Actor } from "./access";
import { env } from "./env";
import { UserError } from "./errors";
import { contractHash } from "./finance";
import { notifyTrainer } from "./notify";
import { RESOURCES } from "./resources";

/** Perubahan status yang didefinisikan pada RESOURCES. Kolom pencatat diisi hanya bila tabelnya memilikinya. */
export async function runRecordAction(db: Db, actor: Actor, key: string, id: string, code: string, reason: string | null) {
  const def = RESOURCES[key], act = def?.actions?.find((x) => x.code === code);
  if (!def || !act || !can(actor, act.perm)) throw new UserError("Tindakan tidak tersedia.");
  if (act.reason && !reason) throw new UserError(`${act.reason} wajib diisi.`);
  const c = getTableColumns(def.table) as Record<string, PgColumn>, now = new Date(), set: Record<string, unknown> = { status: act.to, updatedAt: now };
  if (key === "notices") { await db.update(privacyNotices).set({ status: "archived" }).where(eq(privacyNotices.status, "published")); Object.assign(set, { publishedAt: now, publishedBy: actor.userId }); }
  if (["approve"].includes(code) && c.approvedBy) Object.assign(set, { approvedBy: actor.userId, approvedAt: now });
  if (code === "revoke") Object.assign(set, { approvedBy: null, approvedAt: null });
  if (key === "conflicts") Object.assign(set, { reviewNote: reason, reviewedBy: actor.userId });
  if (key === "contracts" && code === "send") { const [r] = await db.select().from(trainerContracts).where(eq(trainerContracts.id, id)); if (!r?.body) throw new UserError("Isi perjanjian belum ada."); Object.assign(set, { sentAt: now, contentSha256: contractHash(r) }); }
  const rows = (await db.update(def.table).set(set as never).where(and(eq(c.id!, id), inArray(c.status!, act.from))).returning()) as Record<string, unknown>[];
  if (!rows.length) throw new UserError("Status data ini sudah berubah. Muat ulang halaman.");
  if (key === "contracts" && code === "send") { const r = rows[0]! as { trainerId: string; contractNo: string }; const [t] = await db.select({ name: trainerProfiles.fullName }).from(trainerProfiles).where(eq(trainerProfiles.id, r.trainerId)); await notifyTrainer(db, r.trainerId, { template: "contract.sent", key: `contract:${id}`, vars: { nama: t!.name, nomor: r.contractNo, tautan: `${env.appUrl()}/portal/kontrak` } }); }
  await audit(db, actor, `${key}.${code}`, key, id, { reason });
}
