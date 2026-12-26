import "server-only";
import { and, eq, sql } from "drizzle-orm";
import type { Db } from "@/db/client";
import { jobs, notificationLogs, notificationTemplates } from "@/db/schema";
import { sealJson } from "./crypto";

type Mail = { template: string; to: string | null; trainerId?: string | null; key: string; vars: Record<string, string>; language?: string; channel?: "email" | "whatsapp" };
export const fill = (text: string, vars: Record<string, string>) => text.replace(/\{\{(\w+)\}\}/g, (_, k: string) => vars[k] ?? "");
export async function template(db: Db, code: string, language = "id") {
  const rows = await db.select().from(notificationTemplates).where(eq(notificationTemplates.code, code));
  return rows.find((r) => r.language === language) ?? rows.find((r) => r.language === "id") ?? null;
}
/**
 * Pesan dicatat dan dijadwalkan dalam transaksi pemanggil. Kunci idempotensi mencegah kiriman ganda.
 * WhatsApp selalu berstatus "manual": petugas mengirimnya sendiri sampai WhatsApp Business Platform resmi tersambung.
 */
export async function notify(db: Db, m: Mail): Promise<boolean> {
  if (!m.to) return false;
  const t = await template(db, m.template, m.language);
  if (!t) throw new Error(`Template notifikasi ${m.template} belum tersedia.`);
  if (!t.active) return false;
  // Pesan pemasaran memerlukan persetujuan tersendiri dan tidak pernah menumpang pada notifikasi operasional.
  if (t.category === "marketing") {
    const { rows } = await db.execute<{ ok: boolean }>(sql`select consent_active(${m.trainerId ?? null}::uuid, 'marketing') ok`);
    if (!rows[0]?.ok) return false;
  }
  const channel = m.channel ?? "email", key = `${channel}:${m.key}`, id = crypto.randomUUID();
  const { rowCount } = await db.insert(notificationLogs).values({ id, templateCode: m.template, category: t.category, channel, recipient: m.to, trainerId: m.trainerId ?? null, subject: fill(t.subject, m.vars), sealedBody: sealJson(fill(channel === "whatsapp" ? t.whatsapp : t.body, m.vars), `notification:${id}`), status: channel === "whatsapp" ? "manual" : "queued", idempotencyKey: key }).onConflictDoNothing();
  if (!rowCount) return false;
  if (channel === "email") await enqueue(db, "email.send", { notificationId: id }, `email:${id}`);
  return true;
}
/** Kirim ke email trainer tanpa membuka alamatnya kepada pemanggil. */
export async function notifyTrainer(db: Db, trainerId: string, m: Omit<Mail, "to" | "trainerId">) {
  const { rows } = await db.execute<{ email: string | null }>(sql`select trainer_email(${trainerId}::uuid) email`);
  return notify(db, { ...m, to: rows[0]?.email ?? null, trainerId });
}
export async function enqueue(db: Db, type: string, payload: Record<string, unknown>, key: string, runAt = new Date()) {
  await db.insert(jobs).values({ type, payload, idempotencyKey: key, runAt }).onConflictDoNothing();
  // Hanya terpasang di server (lihat startup.ts); skrip dan uji menjalankan antrean sendiri.
  (globalThis as { rtiatmsKick?: () => void }).rtiatmsKick?.();
}
export const templateOf = (code: string, language: string) => and(eq(notificationTemplates.code, code), eq(notificationTemplates.language, language));
