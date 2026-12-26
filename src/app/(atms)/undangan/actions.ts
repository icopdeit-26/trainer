"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { attempt, str, type FormState } from "@/lib/action";
import { UserError } from "@/lib/errors";
import { activateInvitation, requestCode } from "@/lib/invitations";
import { clientIpHash, limitOrThrow } from "@/lib/rate-limit";
import { sha256 } from "@/lib/crypto";

export async function openInvitation(_: FormState, f: FormData): Promise<FormState> {
  return attempt(async () => {
    const token = str(f, "link").split(/[?#]/)[0]!.replace(/\/$/, "").split("/").at(-1) ?? "";
    if (!/^[\w-]{20,80}$/.test(token)) throw new UserError("Tempel tautan undangan lengkap dari email atau WhatsApp.");
    redirect(`/undangan/${token}`);
  });
}
export async function sendCode(token: string, _: FormState, f: FormData): Promise<FormState> {
  return attempt(async () => {
    await limitOrThrow("invite-ip", await clientIpHash(), 20, 3600);
    await limitOrThrow("invite-code", sha256(token), 5, 1800);
    const { email } = await requestCode(token, str(f, "email"));
    revalidatePath(`/undangan/${token}`);
    return { ok: `Kode 6 digit dikirim ke ${email} dan berlaku 10 menit.` };
  });
}
export async function activate(token: string, _: FormState, f: FormData): Promise<FormState> {
  return attempt(async () => {
    const ip = await clientIpHash();
    await limitOrThrow("activate-ip", ip, 20, 3600);
    await limitOrThrow("activate", sha256(token), 6, 900);
    const password = String(f.get("password") ?? "");
    if (password !== String(f.get("confirm") ?? "")) throw new UserError("Kedua kata sandi tidak sama.");
    await activateInvitation(token, str(f, "code"), password, f.get("notice") === "on", ip);
    redirect("/masuk?aktif=1");
  });
}
