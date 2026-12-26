import "server-only";
import { randomInt } from "node:crypto";
import { and, eq, inArray, isNull, lt, or, sql } from "drizzle-orm";
import { asSystem, type Db } from "@/db/client";
import { competencyTaxonomy, invitationEvents, trainerCompetencies, trainerContacts, trainerInvitations, trainerProfiles, userRoles, users } from "@/db/schema";
import { passwordProblem } from "./account";
import { audit, SYSTEM } from "./audit";
import type { Actor } from "./access";
import { recordConsent, currentNotice } from "./consent";
import { hashPassword, randomToken, safeEqual, sessionHash } from "./crypto";
import { env } from "./env";
import { UserError } from "./errors";
import { requireGates } from "./gates";
import { fmtDate } from "./labels";
import { notify } from "./notify";
import { nextNumber } from "./numbering";
import { getSettings } from "./settings";

type Invitation = typeof trainerInvitations.$inferSelect;
export const OPEN = ["draft", "sent", "opened"];
const log = (db: Db, invitationId: string, event: string, extra: { channel?: string; actorId?: string | null; detail?: string } = {}) => db.insert(invitationEvents).values({ invitationId, event, ...extra });

export type InvitationInput = { name: string; email: string | null; phone: string | null; competencyId: string | null; language: string; channel: string; note: string | null };
export const normalizePhone = (raw: string) => { const d = raw.replace(/\D/g, ""); return d.startsWith("0") ? `62${d.slice(1)}` : d; };
export function invitationProblem(i: InvitationInput): string | null {
  if (i.name.length < 3 || i.name.length > 120) return "Nama minimal 3 huruf.";
  if (i.email && !/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(i.email)) return "Email tidak valid.";
  if (i.phone && !/^\d{9,15}$/.test(i.phone)) return "Nomor WhatsApp tidak valid.";
  if (!i.email && !i.phone) return "Isi email atau nomor WhatsApp.";
  if (i.channel !== "whatsapp" && !i.email) return "Pengiriman lewat email memerlukan alamat email.";
  if (i.channel !== "email" && !i.phone) return "Pengiriman lewat WhatsApp memerlukan nomor.";
  return null;
}
/** Pencocokan aturan, tanpa AI: email, nomor, atau nama yang sama pada undangan dan profil. */
export async function duplicates(i: { name: string; email: string | null; phone: string | null }) {
  return asSystem(async (db) => {
    const name = i.name.toLowerCase().replace(/[^\p{L} ]/gu, "").trim();
    const { rows } = await db.execute<{ no: string; why: string }>(sql`
      select t.trainer_no no, case when lower(c.email) = ${i.email ?? ""} then 'email sama' when c.phone = ${i.phone ?? "-"} then 'nomor sama' else 'nama sama' end why from trainer_profiles t join trainer_contacts c on c.trainer_id = t.id
        where t.deleted_at is null and (lower(c.email) = ${i.email ?? ""} or c.phone = ${i.phone ?? "-"} or btrim(regexp_replace(lower(t.full_name), '[^[:alpha:] ]', '', 'g')) = ${name})
      union all select v.invitation_no, 'undangan aktif' from trainer_invitations v where v.deleted_at is null and v.status in ('draft','sent','opened') and (lower(v.email) = ${i.email ?? ""} or v.phone = ${i.phone ?? "-"}) limit 5`);
    return rows.map((r) => `${r.no} (${r.why})`);
  });
}
export async function createInvitation(db: Db, actor: Actor, input: InvitationInput, batchNo?: string) {
  const problem = invitationProblem(input);
  if (problem) throw new UserError(problem);
  const [row] = await db.insert(trainerInvitations).values({ ...input, invitationNo: await nextNumber(db, "invitation"), batchNo, createdBy: actor.userId }).returning();
  await log(db, row!.id, "created", { actorId: actor.userId });
  await audit(db, actor, "invitation.create", "trainer_invitations", row!.id, { invitationNo: row!.invitationNo });
  return row!;
}
/** Setiap pengiriman memakai token baru, sehingga tautan sebelumnya langsung tidak berlaku. */
async function issue(db: Db, i: Invitation, template: string, who: { userId: string | null; name: string }) {
  const token = randomToken(), cfg = await getSettings(db);
  const expiresAt = template === "invitation.reminder" && i.expiresAt ? i.expiresAt : new Date(Date.now() + Number(cfg["invitation.valid_days"]) * 86_400_000);
  await db.update(trainerInvitations).set({ tokenHash: sessionHash(token), codeHash: null, expiresAt, status: i.status === "opened" ? "opened" : "sent", sentAt: i.sentAt ?? new Date(), updatedAt: new Date(), ...(template === "invitation.reminder" ? { remindersSent: i.remindersSent + 1, lastReminderAt: new Date() } : {}) }).where(eq(trainerInvitations.id, i.id));
  const vars = { nama: i.name, berlaku: fmtDate(expiresAt, i.language === "en" ? "en-GB" : "id-ID"), tautan: `${env.appUrl()}/undangan/${token}` };
  for (const channel of ["email", "whatsapp"] as const) if (i.channel === channel || i.channel === "both") {
    await notify(db, { template, to: channel === "email" ? i.email : i.phone, key: `invitation:${sessionHash(token)}`, vars, language: i.language, channel });
    await log(db, i.id, template === "invitation" ? "sent" : "reminded", { channel, actorId: who.userId });
  }
  await audit(db, who, template === "invitation" ? "invitation.send" : "invitation.remind", "trainer_invitations", i.id, { channel: i.channel });
  return token;
}
export async function sendInvitation(actor: Actor, id: string) {
  return asSystem(async (db) => {
    await requireGates(db, "undangan");
    const [i] = await db.select().from(trainerInvitations).where(and(eq(trainerInvitations.id, id), isNull(trainerInvitations.deletedAt))).for("update");
    if (!i || ![...OPEN, "expired"].includes(i.status)) throw new UserError("Undangan ini sudah diaktifkan atau dicabut.");
    return issue(db, { ...i, status: i.status === "expired" ? "sent" : i.status }, "invitation", actor);
  }, actor.userId);
}
export async function revokeInvitation(db: Db, actor: Actor, id: string) {
  const done = await db.update(trainerInvitations).set({ status: "revoked", tokenHash: null, codeHash: null, revokedAt: new Date(), updatedAt: new Date() }).where(and(eq(trainerInvitations.id, id), inArray(trainerInvitations.status, [...OPEN, "expired"]))).returning({ id: trainerInvitations.id });
  if (!done.length) throw new UserError("Undangan ini sudah diaktifkan atau dicabut.");
  await log(db, id, "revoked", { actorId: actor.userId });
  await audit(db, actor, "invitation.revoke", "trainer_invitations", id);
}
/** Baris: nama, email, WhatsApp, kode kompetensi. Seluruh baris diperiksa sebelum satu pun disimpan. */
export function parseRows(raw: string): { line: number; cells: string[] }[] {
  const lines = raw.replace(/^\uFEFF/, "").split(/\r?\n/).map((l, i) => ({ line: i + 1, text: l.trim() })).filter((l) => l.text);
  const sep = lines[0] && lines[0].text.includes("\t") ? "\t" : lines[0]?.text.includes(";") ? ";" : ",";
  return lines.map((l) => ({ line: l.line, cells: (sep === "," ? l.text.match(/("([^"]|"")*"|[^,]*)(,|$)/g) ?? [] : l.text.split(sep)).map((c) => c.replace(/,$/, "").replace(/^"|"$/g, "").replace(/""/g, '"').trim()) })).filter((r) => !/^nama$/i.test(r.cells[0] ?? ""));
}
export async function importInvitations(db: Db, actor: Actor, raw: string, language: string, channel: string) {
  const rows = parseRows(raw);
  if (!rows.length) throw new UserError("Tidak ada baris yang dapat dibaca.");
  if (rows.length > 200) throw new UserError("Maksimal 200 baris per impor.");
  const codes = new Map((await db.select().from(competencyTaxonomy)).map((c) => [c.code.toUpperCase(), c.id])), problems: string[] = [], seen = new Set<string>(), inputs: InvitationInput[] = [];
  for (const { line, cells } of rows) {
    const [name = "", email = "", phone = "", code = ""] = cells;
    const input: InvitationInput = { name, email: email.toLowerCase() || null, phone: phone ? normalizePhone(phone) : null, competencyId: codes.get(code.toUpperCase()) ?? null, language, channel, note: null };
    const problem = invitationProblem(input) ?? (code && !input.competencyId ? `Kode kompetensi ${code} tidak dikenal.` : null) ?? (input.email && seen.has(input.email) ? "Email berulang di dalam berkas." : null);
    if (problem) problems.push(`Baris ${line}: ${problem}`);
    if (input.email) seen.add(input.email);
    inputs.push(input);
  }
  if (problems.length) return { created: 0, problems: problems.slice(0, 20) };
  const batchNo = await nextNumber(db, "batch");
  for (const i of inputs) await createInvitation(db, actor, i, batchNo);
  return { created: inputs.length, problems: [], batchNo };
}

/* ───── Sisi penerima undangan: belum punya sesi, jadi berjalan sebagai sistem dengan token sebagai kunci ───── */
const mask = (email: string) => email.replace(/^(.)(.*)(@.*)$/, (_, a: string, b: string, c: string) => a + "•".repeat(Math.min(6, Math.max(2, b.length))) + c);
async function byToken(db: Db, token: string) {
  if (!/^[\w-]{20,80}$/.test(token)) return null;
  const [i] = await db.select().from(trainerInvitations).where(and(eq(trainerInvitations.tokenHash, sessionHash(token)), isNull(trainerInvitations.deletedAt))).for("update");
  return i && ["sent", "opened"].includes(i.status) && i.expiresAt && i.expiresAt > new Date() ? i : null;
}
export const viewInvitation = (token: string) => asSystem(async (db) => {
  const i = await byToken(db, token);
  return i ? { email: i.email ? mask(i.email) : null, language: i.language, codeSent: Boolean(i.codeHash && i.codeExpiresAt! > new Date()), codeEmail: i.codeEmail ? mask(i.codeEmail) : null } : null;
});
/** Status "dibuka" dicatat saat penerima meminta kode, bukan saat halaman dimuat, supaya pemindai tautan tidak tercatat sebagai orang. */
export const requestCode = (token: string, typed: string) => asSystem(async (db) => {
  const i = await byToken(db, token);
  if (!i) throw new UserError("Undangan tidak berlaku atau sudah kedaluwarsa.");
  const email = i.email ?? typed.trim().toLowerCase();
  if (!/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(email)) throw new UserError("Isi alamat email yang valid.");
  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  await db.update(trainerInvitations).set({ codeHash: sessionHash(`${i.id}:${code}`), codeEmail: email, codeExpiresAt: new Date(Date.now() + 600_000), status: "opened", openedAt: i.openedAt ?? new Date() }).where(eq(trainerInvitations.id, i.id));
  await notify(db, { template: "invitation.code", to: email, key: `invitation-code:${i.id}:${Date.now()}`, vars: { kode: code }, language: i.language });
  await log(db, i.id, "code_requested");
  return { email: mask(email), code };
});
export async function activateInvitation(token: string, code: string, password: string, acknowledged: boolean, ipHash: string) {
  if (!acknowledged) throw new UserError("Baca pemberitahuan privasi dan beri tanda sebelum melanjutkan.");
  const preview = await asSystem((db) => byToken(db, token));
  if (!preview?.codeEmail) throw new UserError("Undangan tidak berlaku atau sudah kedaluwarsa.");
  const problem = passwordProblem(password, preview.codeEmail);
  if (problem) throw new UserError(problem);
  const passwordHash = await hashPassword(password);
  return asSystem(async (db) => {
    const i = await byToken(db, token);
    if (!i?.codeHash || !i.codeEmail || i.codeExpiresAt! < new Date() || !safeEqual(i.codeHash, sessionHash(`${i.id}:${code.replace(/\D/g, "")}`))) throw new UserError("Kode tidak cocok atau sudah kedaluwarsa. Minta kode baru.");
    const [taken] = await db.select({ id: users.id }).from(users).where(sql`lower(${users.email}) = ${i.codeEmail}`);
    // Undangan tidak pernah membuka profil yang sudah ada.
    if (taken) throw new UserError("Email ini sudah memiliki akun. Masuk dengan kata sandi Anda, atau pakai fitur lupa kata sandi.");
    if (!(await currentNotice(db))) throw new UserError("Pendaftaran sedang ditutup sementara. Hubungi RTI Institute.");
    const [t] = await db.insert(trainerProfiles).values({ trainerNo: await nextNumber(db, "trainer"), fullName: i.name, status: "onboarding", lastActiveAt: new Date() }).returning();
    await db.insert(trainerContacts).values({ trainerId: t!.id, email: i.codeEmail, phone: i.phone });
    if (i.competencyId) await db.insert(trainerCompetencies).values({ trainerId: t!.id, competencyId: i.competencyId, selfLevel: 3 });
    const [u] = await db.insert(users).values({ email: i.codeEmail, name: i.name, passwordHash, status: "active", trainerId: t!.id, emailVerifiedAt: new Date() }).returning();
    await db.insert(userRoles).values({ userId: u!.id, roleCode: "associate_trainer", grantedBy: i.createdBy });
    const basis = i.email ? "email_undangan" : "tautan_whatsapp";
    await db.update(trainerInvitations).set({ status: "verified", tokenHash: null, codeHash: null, verifiedAt: new Date(), trainerId: t!.id, identityBasis: basis }).where(eq(trainerInvitations.id, i.id));
    await log(db, i.id, "verified", { detail: basis });
    await recordConsent(db, { userId: u!.id, name: u!.name }, t!.id, "onboarding", "granted", { invitation: i.invitationNo, method: "kode email", ipHash: ipHash.slice(0, 16), at: new Date().toISOString() });
    await audit(db, { userId: u!.id, name: u!.name }, "invitation.activate", "trainer_profiles", t!.id, { invitationNo: i.invitationNo, basis });
    return u!;
  });
}
/** Menyamakan status undangan dengan perjalanan profil supaya admin memantau dari satu tempat. */
export const syncInvitation = (db: Db, trainerId: string, status: string) => db.execute(sql`select sync_invitation(${trainerId}::uuid, ${status})`);
export async function invitationSweep(db: Db) {
  const cfg = await getSettings(db), gap = Number(cfg["invitation.reminder_days"]), max = Number(cfg["invitation.max_reminders"]);
  const gone = await db.update(trainerInvitations).set({ status: "expired", tokenHash: null, codeHash: null }).where(and(inArray(trainerInvitations.status, ["sent", "opened"]), lt(trainerInvitations.expiresAt, new Date()))).returning({ id: trainerInvitations.id });
  for (const g of gone) await log(db, g.id, "expired");
  const due = await db.select().from(trainerInvitations).where(and(inArray(trainerInvitations.status, ["sent", "opened"]), isNull(trainerInvitations.deletedAt), lt(trainerInvitations.remindersSent, max), inArray(trainerInvitations.channel, ["email", "both"]), lt(trainerInvitations.sentAt, new Date(Date.now() - gap * 86_400_000)), or(isNull(trainerInvitations.lastReminderAt), lt(trainerInvitations.lastReminderAt, new Date(Date.now() - gap * 86_400_000)))));
  for (const i of due) await issue(db, i, "invitation.reminder", SYSTEM);
  return { expired: gone.length, reminded: due.length };
}
