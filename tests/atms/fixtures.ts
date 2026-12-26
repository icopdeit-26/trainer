import { eq } from "drizzle-orm";
import { asSystem, withDb, type Db } from "@/db/client";
import { competencyTaxonomy, dataRetentionPolicies, privacyNotices, privacyRegisters, systemSettings, userRoles, users } from "@/db/schema";
import { loadAccess, type Actor } from "@/lib/access";
import type { RoleCode } from "@/lib/rbac";
import { seedReference } from "@/lib/reference-data";

export const EVIDENCE = { method: "uji" };
export async function staff(role: RoleCode, name: string = role): Promise<Actor> {
  return asSystem(async (db) => {
    const [u] = await db.insert(users).values({ email: `${name}@uji.example.invalid`, name, status: "active" }).returning();
    await db.insert(userRoles).values({ userId: u!.id, roleCode: role });
    return actorOf(db, u!.id);
  });
}
export async function actorOf(db: Db, id: string): Promise<Actor> {
  const [u] = await db.select().from(users).where(eq(users.id, id)), a = await loadAccess(db, id);
  return { userId: u!.id, sessionId: "00000000-uji", name: u!.name, email: u!.email, scope: a.roles[0]!.scope, roles: a.roles, perms: a.perms, trainerId: u!.trainerId, mfaEnabled: true };
}
export const act = <T>(a: Actor, run: (db: Db) => Promise<T>) => withDb({ scope: a.scope, userId: a.userId, trainerId: a.trainerId, perms: a.perms }, run);
export const setting = (key: string, value: string) => asSystem((db) => db.insert(systemSettings).values({ key, value }).onConflictDoUpdate({ target: systemSettings.key, set: { value } }));
/** Lingkungan uji dengan syarat tata kelola terpenuhi. Di produksi, langkah ini dilakukan DPO, Legal, dan Management. */
export async function ready(dpo: Actor, approver: Actor) {
  await setting("org.privacy_contact", "dpo@uji.example.invalid");
  await act(dpo, (db) => db.update(privacyNotices).set({ status: "published", publishedAt: new Date(), publishedBy: dpo.userId }));
  for (const code of ["TRANSFER-HOSTING", "TRANSFER-DATABASE", "TRANSFER-ANTHROPIC", "DPIA-ATMS"]) await act(approver, (db) => db.update(privacyRegisters).set({ status: "approved", approvedBy: approver.userId, approvedAt: new Date() }).where(eq(privacyRegisters.code, code)));
  await asSystem((db) => db.update(dataRetentionPolicies).set({ validated: true }));
}
export const seed = () => asSystem(seedReference);
export const competency = async (code: string) => (await asSystem((db) => db.select().from(competencyTaxonomy).where(eq(competencyTaxonomy.code, code))))[0]!.id;
export const form = (v: Record<string, string | string[] | File>) => { const f = new FormData(); for (const [k, x] of Object.entries(v)) (Array.isArray(x) ? x : [x]).forEach((y) => f.append(k, y)); return f; };
export type TrainerActor = Actor & { trainerId: string };
