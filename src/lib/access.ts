import "server-only";
import { eq } from "drizzle-orm";
import type { Db } from "@/db/client";
import { rolePermissions, roles, userRoles } from "@/db/schema";
import type { Permission, RoleCode, Scope } from "./rbac";

/* Dipisah dari auth.ts supaya skrip operasional tidak ikut memuat modul navigasi Next.js. */
export type Actor = {
  userId: string; sessionId: string; name: string; email: string; scope: Scope; roles: { code: RoleCode; name: string }[]; perms: ReadonlySet<string>;
  trainerId: string | null; mfaEnabled: boolean;
};
export async function loadAccess(db: Db, userId: string) {
  const assigned = await db.select({ code: roles.code, name: roles.name, scope: roles.scope }).from(userRoles).innerJoin(roles, eq(roles.code, userRoles.roleCode)).where(eq(userRoles.userId, userId));
  const perms = await db.select({ code: rolePermissions.permissionCode }).from(userRoles).innerJoin(rolePermissions, eq(rolePermissions.roleCode, userRoles.roleCode)).where(eq(userRoles.userId, userId));
  return { roles: assigned as { code: RoleCode; name: string; scope: Scope }[], perms: new Set(perms.map((p) => p.code)) };
}
export const can = (actor: Actor, permission: Permission) => actor.perms.has(permission);
/** Bukti autentikasi yang proporsional: sesi, metode, dan waktu. Alamat IP hanya berupa HMAC. */
export const authEvidence = (a: Actor, ipHash: string) => ({ userId: a.userId, session: a.sessionId.slice(0, 8), method: a.mfaEnabled ? "password+totp" : "password", ipHash: ipHash.slice(0, 16), at: new Date().toISOString() });
