import "server-only";
import { and, eq, inArray, isNull, lt, lte, or, sql } from "drizzle-orm";
import nodemailer from "nodemailer";
import { asSystem } from "@/db/client";
import { jobs, notificationLogs, proposalCvApprovals, rateLimits, sessions, trainerAssignments, trainerCertifications, trainerContracts, trainerProfiles } from "@/db/schema";
import { audit, SYSTEM } from "./audit";
import { unsealJson } from "./crypto";
import { env } from "./env";
import { UserError } from "./errors";
import { invitationSweep } from "./invitations";
import { addDays, fmtDate, today } from "./labels";
import { enqueue, notifyTrainer } from "./notify";
import { onboardingReminders } from "./onboarding";
import { retentionScan } from "./privacy";

type Job = typeof jobs.$inferSelect;
class Held extends Error {}

const escapeHtml = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
function html(body: string) {
  const text = escapeHtml(body).replace(/https?:\/\/[^\s<]+/g, (u) => `<a href="${u}" style="color:#8a4b00">${u}</a>`).replace(/\n/g, "<br>");
  return `<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.6;color:#131f2e;max-width:560px;margin:auto;padding:24px"><div style="border-left:4px solid #f28c18;padding-left:12px;font-size:18px;font-weight:bold;margin-bottom:20px">RTI Institute</div>${text}</div>`;
}
async function sendEmail(job: Job) {
  const smtp = env.smtp();
  if (!smtp) throw new Held("SMTP belum diatur.");
  const [n] = await asSystem((db) => db.select().from(notificationLogs).where(eq(notificationLogs.id, String(job.payload.notificationId))));
  if (!n || n.status === "sent" || !n.sealedBody) return;
  const body = unsealJson<string>(n.sealedBody, `notification:${n.id}`);
  let error: string | null = null;
  try {
    const transport = nodemailer.createTransport({ host: smtp.host, port: smtp.port, secure: smtp.secure, auth: smtp.auth, requireTLS: !smtp.secure && !["localhost", "127.0.0.1"].includes(smtp.host), connectionTimeout: 10_000, socketTimeout: 20_000 });
    await transport.sendMail({ from: smtp.from, to: n.recipient, subject: n.subject, text: body, html: html(body), messageId: `<${n.id}@rtiatms>` });
  } catch (e) { error = (e as Error).message.slice(0, 300); }
  await asSystem((db) => db.update(notificationLogs).set({ attempts: job.attempts, error, ...(error ? { status: "failed" } : { status: "sent", sentAt: new Date() }) }).where(eq(notificationLogs.id, n.id)));
  if (error) throw new Error(error);
}

/** Pemindaian harian: kunci idempotensi membuatnya aman dipanggil berkali-kali. */
export async function dailyScan() {
  const day = today(), out = await asSystem(async (db) => {
    const invitations = await invitationSweep(db);
    let reminders = 0;
    for (const left of [90, 60, 30]) for (const { c, name } of await db.select({ c: trainerCertifications, name: trainerProfiles.fullName }).from(trainerCertifications).innerJoin(trainerProfiles, eq(trainerProfiles.id, trainerCertifications.trainerId)).where(and(eq(trainerCertifications.validUntil, addDays(day, left)), isNull(trainerCertifications.deletedAt), eq(trainerProfiles.status, "active"))))
      if (await notifyTrainer(db, c.trainerId, { template: "certification.expiry", key: `cert:${c.id}:${c.validUntil}:${left}`, vars: { nama: name, sertifikasi: c.name, sisa: String(left), tanggal: fmtDate(c.validUntil), tautan: `${env.appUrl()}/portal/profil/sertifikasi` } })) reminders++;
    for (const left of [60, 30]) for (const { c, name } of await db.select({ c: trainerContracts, name: trainerProfiles.fullName }).from(trainerContracts).innerJoin(trainerProfiles, eq(trainerProfiles.id, trainerContracts.trainerId)).where(and(eq(trainerContracts.endsOn, addDays(day, left)), eq(trainerContracts.status, "accepted"))))
      if (await notifyTrainer(db, c.trainerId, { template: "contract.expiry", key: `contract:${c.id}:${left}`, vars: { nama: name, nomor: c.contractNo, sisa: String(left), tanggal: fmtDate(c.endsOn), tautan: `${env.appUrl()}/portal/kontrak` } })) reminders++;
    for (const [date, kegiatan, field] of [[addDays(day, 3), "pelaksanaan pelatihan", trainerAssignments.startsOn], [addDays(day, 1), "pelaksanaan pelatihan", trainerAssignments.startsOn], [addDays(day, 2), "penyerahan materi", trainerAssignments.preparationDue], [addDays(day, 1), "pengisian evaluasi", trainerAssignments.evaluationDue]] as const) for (const { a, name } of await db.select({ a: trainerAssignments, name: trainerProfiles.fullName }).from(trainerAssignments).innerJoin(trainerProfiles, eq(trainerProfiles.id, trainerAssignments.trainerId)).where(and(eq(field, date), inArray(trainerAssignments.status, ["confirmed", "completed"]))))
      if (await notifyTrainer(db, a.trainerId, { template: "training.reminder", key: `training:${a.id}:${kegiatan}:${date}:${day}`, vars: { nama: name, nomor: a.assignmentNo, kegiatan, jadwal: fmtDate(date), tautan: `${env.appUrl()}/portal/penugasan` } })) reminders++;
    await db.update(proposalCvApprovals).set({ status: "expired" }).where(and(eq(proposalCvApprovals.status, "requested"), lt(proposalCvApprovals.expiresAt, new Date())));
    const proposed = await retentionScan(db);
    await db.delete(rateLimits).where(sql`${rateLimits.windowStart} < now() - interval '2 days'`);
    await db.delete(sessions).where(sql`${sessions.expiresAt} < now() - interval '30 days'`);
    // Isi pesan yang sudah terkirim tidak perlu disimpan lama; catatan pengirimannya tetap ada.
    await db.update(notificationLogs).set({ sealedBody: "" }).where(and(eq(notificationLogs.status, "sent"), lt(notificationLogs.createdAt, new Date(Date.now() - 30 * 86_400_000))));
    return { ...invitations, reminders, proposed };
  });
  return { ...out, onboarding: await onboardingReminders() };
}
async function run(job: Job) {
  if (job.type === "email.send") return sendEmail(job);
  if (job.type === "daily.scan") { await dailyScan(); return; }
  throw new Error(`Jenis pekerjaan ${job.type} tidak dikenal.`);
}
/** Dipanggil cron Hostinger. Batas waktu menjaga proses selesai jauh sebelum batas 120 detik server. */
export async function runJobs(budgetMs = 45_000) {
  const stop = Date.now() + budgetMs;
  const tally = { done: 0, failed: 0, dead: 0, held: 0 };
  await asSystem((db) => enqueue(db, "daily.scan", {}, `daily:${today()}`));
  if (env.smtp()) await asSystem(async (db) => {
    await db.update(jobs).set({ status: "queued", runAt: new Date() }).where(eq(jobs.status, "held"));
    await db.update(notificationLogs).set({ status: "queued" }).where(eq(notificationLogs.status, "held"));
  });
  while (Date.now() < stop) {
    // Pekerjaan yang ditinggal proses mati diambil lagi setelah 10 menit.
    const job = await asSystem(async (db) => {
      const [j] = await db.select().from(jobs).where(and(or(eq(jobs.status, "queued"), eq(jobs.status, "running")), lte(jobs.runAt, new Date()))).orderBy(jobs.runAt).limit(1).for("update", { skipLocked: true });
      if (!j) return null;
      const [claimed] = await db.update(jobs).set({ status: "running", attempts: j.attempts + 1, runAt: new Date(Date.now() + 10 * 60_000) }).where(eq(jobs.id, j.id)).returning();
      return claimed!;
    });
    if (!job) break;
    let patch: Partial<Job>;
    try {
      await run(job);
      patch = { status: "done", finishedAt: new Date(), lastError: null };
      tally.done++;
    } catch (e) {
      const message = (e as Error).message.slice(0, 500);
      if (e instanceof Held) { patch = { status: "held", attempts: job.attempts - 1, lastError: message }; tally.held++; }
      else if (job.attempts >= job.maxAttempts || e instanceof UserError) { patch = { status: "dead", finishedAt: new Date(), lastError: message }; tally.dead++; }
      else { patch = { status: "queued", runAt: new Date(Date.now() + 60_000 * 4 ** (job.attempts - 1)), lastError: message }; tally.failed++; }
    }
    await asSystem(async (db) => {
      await db.update(jobs).set(patch).where(eq(jobs.id, job.id));
      if (job.type === "email.send" && (patch.status === "held" || patch.status === "dead")) await db.update(notificationLogs).set({ status: patch.status }).where(eq(notificationLogs.id, String(job.payload.notificationId)));
      if (patch.status === "dead") await audit(db, SYSTEM, "job.dead", "jobs", job.id, { type: job.type, error: patch.lastError });
    });
  }
  return tally;
}
