import { eq } from "drizzle-orm";
import { asSystem } from "@/db/client";
import { users } from "@/db/schema";
import { audit } from "@/lib/audit";
import { verifyPassword } from "@/lib/crypto";
import { apiActor, deny, fileResponse } from "@/lib/http";
import { exportData } from "@/lib/privacy";
import { hit } from "@/lib/rate-limit";

/** Salinan data hanya diberikan setelah kata sandi dimasukkan lagi. */
export async function POST(request: Request) {
  const actor = await apiActor();
  if (actor instanceof Response) return actor;
  if (!actor.trainerId || request.headers.get("sec-fetch-site") !== "same-origin") return deny();
  if (!(await hit(`export:${actor.userId}`, 6, 3600))) return deny(429);
  const password = String((await request.formData()).get("password") ?? ""), [u] = await asSystem((db) => db.select({ h: users.passwordHash }).from(users).where(eq(users.id, actor.userId)));
  if (!(await verifyPassword(password, u?.h ?? null))) return new Response("Kata sandi tidak cocok. Kembali ke halaman sebelumnya lalu coba lagi.", { status: 403, headers: { "Content-Type": "text/plain; charset=utf-8" } });
  await asSystem((db) => audit(db, actor, "dsr.self_export", "trainer_profiles", actor.trainerId));
  return fileResponse(Buffer.from(JSON.stringify(await exportData(actor.trainerId), null, 2)), "salinan-data-rti.json", "application/json");
}
