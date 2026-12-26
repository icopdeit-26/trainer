import "server-only";
import { and, eq, isNull } from "drizzle-orm";
import { cookies, headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { cache } from "react";
import { asSystem, withDb, type Db, type DbIdentity } from "@/db/client";
import { sessions, users } from "@/db/schema";
import { randomToken, sessionHash } from "./crypto";
import { env } from "./env";
import { can, loadAccess, type Actor } from "./access";
import type { Permission, Scope } from "./rbac";

const HOURS = 3_600_000;
const ABSOLUTE_MS = 12 * HOURS;
const IDLE_MS = 2 * HOURS;
const cookieName = () => (env.secureCookies() ? "__Host-rtiatms" : "rtiatms");

export async function startSession(db: Db, userId: string, stage: "full" | "mfa" | "enroll") {
  const token = randomToken();
  const ttl = stage === "full" ? ABSOLUTE_MS : 15 * 60_000;
  await db.insert(sessions).values({ userId, stage, tokenHash: sessionHash(token), expiresAt: new Date(Date.now() + ttl), userAgent: (await headers()).get("user-agent")?.slice(0, 200) });
  (await cookies()).set(cookieName(), token, { httpOnly: true, secure: env.secureCookies(), sameSite: "lax", path: "/", maxAge: ttl / 1000 });
}
export async function readSession() {
  const token = (await cookies()).get(cookieName())?.value;
  if (!token) return null;
  return asSystem(async (db) => {
    const [row] = await db.select({ session: sessions, user: users }).from(sessions).innerJoin(users, eq(users.id, sessions.userId))
      .where(and(eq(sessions.tokenHash, sessionHash(token)), isNull(sessions.revokedAt)));
    const now = Date.now();
    if (!row || row.session.expiresAt.getTime() < now || row.session.lastSeenAt.getTime() < now - IDLE_MS || row.user.status !== "active" || row.user.deletedAt) return null;
    if (now - row.session.lastSeenAt.getTime() > 60_000) await db.update(sessions).set({ lastSeenAt: new Date() }).where(eq(sessions.id, row.session.id));
    return row;
  });
}
export async function endSession() {
  const store = await cookies();
  const token = store.get(cookieName())?.value;
  if (token) await asSystem((db) => db.update(sessions).set({ revokedAt: new Date() }).where(eq(sessions.tokenHash, sessionHash(token))));
  store.delete(cookieName());
}
export const getActor = cache(async (): Promise<Actor | null> => {
  const row = await readSession();
  if (!row || row.session.stage !== "full") return null;
  const access = await asSystem((db) => loadAccess(db, row.user.id));
  const scope = access.roles[0]?.scope;
  if (!scope) return null;
  const u = row.user;
  return { userId: u.id, sessionId: row.session.id, name: u.name, email: u.email, scope, roles: access.roles, perms: access.perms, trainerId: u.trainerId, mfaEnabled: u.mfaEnabledAt !== null };
});
export const homeFor = (scope: Scope) => (scope === "trainer" ? "/portal" : "/app");

export async function requireActor(...scopes: Scope[]): Promise<Actor> {
  const actor = await getActor();
  if (!actor) redirect("/masuk");
  if (scopes.length && !scopes.includes(actor.scope)) redirect(homeFor(actor.scope));
  return actor;
}
/** Halaman dan aksi tanpa izin dijawab seperti halaman yang tidak ada. */
export async function requirePerm(...anyOf: Permission[]): Promise<Actor> {
  const actor = await requireActor("staff");
  if (!anyOf.some((p) => can(actor, p))) notFound();
  return actor;
}
export const identity = (a: Actor): DbIdentity => ({ scope: a.scope, userId: a.userId, trainerId: a.trainerId, perms: a.perms });
export const asActor = <T>(actor: Actor, run: (db: Db) => Promise<T>) => withDb(identity(actor), run);
/** Trainer yang masuk, beserta id profilnya. Dipakai seluruh halaman dan aksi portal. */
export async function requireTrainer(): Promise<Actor & { trainerId: string }> {
  const actor = await requireActor("trainer");
  if (!actor.trainerId) notFound();
  return actor as Actor & { trainerId: string };
}
export { authEvidence, can, loadAccess, type Actor } from "./access";
