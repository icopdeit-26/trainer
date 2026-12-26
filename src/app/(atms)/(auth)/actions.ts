"use server";
import { and, eq, isNull, sql } from "drizzle-orm";
import { redirect } from "next/navigation";
import { asSystem } from "@/db/client";
import { sessions, users } from "@/db/schema";
import { checkPassword, issueRecoveryCodes, needsMfa, sendAccountEmail, setPassword, useRecoveryCode, verifyTotp } from "@/lib/account";
import { attempt, str, type FormState } from "@/lib/action";
import { audit, securityEvent } from "@/lib/audit";
import { endSession, homeFor, loadAccess, readSession, startSession } from "@/lib/auth";
import { UserError } from "@/lib/errors";
import { clientIpHash, limitOrThrow } from "@/lib/rate-limit";

export async function signIn(_: FormState, form: FormData): Promise<FormState> {
  return attempt(async () => {
    const email = str(form, "email").toLowerCase();
    const ip = await clientIpHash();
    await limitOrThrow("login-ip", ip, 40, 900);
    await limitOrThrow("login", `${ip}:${email}`, 10, 900);
    const user = await checkPassword(email, String(form.get("password") ?? ""), ip);
    if (!user) throw new UserError("Email atau kata sandi tidak cocok.");
    const next = await asSystem(async (db) => {
      const access = await loadAccess(db, user.id);
      const scope = access.roles[0]?.scope;
      if (!scope) throw new UserError("Akun ini belum memiliki peran. Hubungi administrator.");
      const stage = user.mfaEnabledAt ? "mfa" : needsMfa(scope) ? "enroll" : "full";
      await startSession(db, user.id, stage);
      if (stage !== "full") return "/masuk/mfa";
      await db.update(users).set({ lastLoginAt: new Date() }).where(eq(users.id, user.id));
      return homeFor(scope);
    });
    redirect(next);
  });
}
export async function submitMfa(_: FormState, form: FormData): Promise<FormState> {
  return attempt(async () => {
    const current = await readSession();
    if (!current || current.session.stage === "full") redirect("/masuk");
    const { user, session } = current;
    await limitOrThrow("mfa", user.id, 8, 600);
    const code = str(form, "code").replace(/\s/g, "");
    const enrolling = session.stage === "enroll";
    const codes = await asSystem(async (db) => {
      const valid = (await verifyTotp(db, user.id, code)) || (!enrolling && (await useRecoveryCode(db, user.id, code)));
      if (!valid) {
        await securityEvent(db, "mfa_failed", "info", { userId: user.id });
        return null;
      }
      await db.update(sessions).set({ revokedAt: new Date() }).where(eq(sessions.id, session.id));
      await startSession(db, user.id, "full");
      await db.update(users).set({ lastLoginAt: new Date(), ...(enrolling ? { mfaEnabledAt: new Date() } : {}) }).where(eq(users.id, user.id));
      if (!enrolling) return [];
      await audit(db, { userId: user.id, name: user.name }, "account.mfa_enabled", "users", user.id);
      return issueRecoveryCodes(db, user.id);
    });
    if (codes === null) throw new UserError("Kode tidak cocok atau sudah dipakai. Tunggu kode berikutnya di aplikasi autentikator.");
    if (codes.length === 0) {
      const access = await asSystem((db) => loadAccess(db, user.id));
      redirect(homeFor(access.roles[0]!.scope));
    }
    return { ok: "Autentikasi dua langkah aktif. Simpan kode pemulihan ini sekarang karena tidak akan ditampilkan lagi.", detail: codes };
  });
}
export async function signOut() {
  await endSession();
  redirect("/masuk");
}
export async function requestReset(_: FormState, form: FormData): Promise<FormState> {
  return attempt(async () => {
    const email = str(form, "email").toLowerCase();
    await limitOrThrow("reset", await clientIpHash(), 6, 3600);
    await asSystem(async (db) => {
      const [user] = await db.select().from(users).where(and(sql`lower(${users.email}) = ${email}`, isNull(users.deletedAt)));
      if (user && user.status === "active") await sendAccountEmail(db, user, "reset_password");
      if (user && user.status === "invited") await sendAccountEmail(db, user, "set_password");
    });
    return { ok: "Bila email itu terdaftar, tautan pengaturan ulang akan dikirim dan berlaku 1 jam." };
  });
}
export async function choosePassword(token: string, _: FormState, form: FormData): Promise<FormState> {
  return attempt(async () => {
    await limitOrThrow("set-password", await clientIpHash(), 20, 3600);
    const password = String(form.get("password") ?? "");
    if (password !== String(form.get("confirm") ?? "")) throw new UserError("Kedua kata sandi tidak sama.");
    await setPassword(token, password);
    return { ok: "Kata sandi tersimpan. Silakan masuk." };
  });
}
