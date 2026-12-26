import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm, PasswordField, Submit } from "@/components/forms";
import { PublicShell } from "@/components/public-shell";
import { Field } from "@/components/ui";
import { viewInvitation } from "@/lib/invitations";
import { clientIpHash, hit } from "@/lib/rate-limit";
import { activate, sendCode } from "../actions";

export const metadata: Metadata = { title: "Aktifkan undangan", referrer: "no-referrer" };
export default async function InvitationPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params, allowed = await hit(`invite-view:${await clientIpHash()}`, 60, 900), i = allowed ? await viewInvitation(token) : null;
  if (!i) return <PublicShell><div className="mx-auto max-w-lg px-5 py-14"><h1 className="text-4xl">Undangan tidak berlaku</h1><p className="mt-3 text-muted">Tautan ini sudah dipakai, digantikan, dicabut, atau kedaluwarsa. Minta tautan baru kepada RTI Institute. Bila akun Anda sudah aktif, langsung masuk.</p><Link href="/masuk" className="btn btn-primary mt-7">Masuk</Link></div></PublicShell>;
  return (
    <PublicShell><div className="mx-auto max-w-xl px-5 py-12">
      <h1 className="text-4xl">Selamat datang</h1>
      <p className="mt-3 text-muted">Undangan ini bersifat pribadi. Kami memastikan identitas Anda lebih dulu, lalu Anda membuat kata sandi.</p>
      <section className="mt-9"><h2 className="text-2xl">1. Verifikasi email</h2>
        <ActionForm action={sendCode.bind(null, token)} className="mt-3 grid gap-4" label="Kirim kode">{i.email ? <p>Kode akan dikirim ke <strong>{i.email}</strong>.</p> : <Field label="Email Anda" name="email" type="email" autoComplete="email" required hint="Email ini menjadi nama pengguna Anda." />}<div><Submit className={i.codeSent ? "btn btn-line" : "btn btn-primary"}>{i.codeSent ? "Kirim ulang kode" : "Kirim kode"}</Submit></div></ActionForm></section>
      {i.codeSent && <section className="mt-10 border-t border-line pt-7"><h2 className="text-2xl">2. Buat akun</h2>
        <ActionForm action={activate.bind(null, token)} className="mt-3 grid gap-5" label="Buat akun">
          <Field label={`Kode 6 digit dari ${i.codeEmail}`} name="code" inputMode="numeric" autoComplete="one-time-code" required maxLength={8} />
          <PasswordField label="Kata sandi" name="password" autoComplete="new-password" hint="Minimal 12 karakter. Rangkaian beberapa kata lebih mudah diingat." /><PasswordField label="Ulangi kata sandi" name="confirm" autoComplete="new-password" />
          <label className="flex gap-3"><input type="checkbox" name="notice" required className="mt-1" /><span>Saya sudah membaca <Link href="/privasi" target="_blank" className="font-semibold text-royal underline">pemberitahuan privasi</Link>. Foto, pemrosesan AI, dan penggunaan CV untuk klien akan ditanyakan terpisah.</span></label>
          <div><Submit>Aktifkan akun</Submit></div>
        </ActionForm></section>}
    </div></PublicShell>
  );
}
