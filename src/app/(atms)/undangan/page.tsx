import type { Metadata } from "next";
import { ActionForm, Submit } from "@/components/forms";
import { PublicShell } from "@/components/public-shell";
import { Field } from "@/components/ui";
import { openInvitation } from "./actions";

export const metadata: Metadata = { title: "Aktifkan undangan" };
export default function InvitationEntry() {
  return <PublicShell><div className="mx-auto max-w-lg px-5 py-14"><h1 className="text-4xl">Aktifkan undangan</h1><p className="mt-3 mb-7 text-muted">Buka tautan pribadi yang Anda terima lewat email atau WhatsApp. Bila tautan tidak terbuka, tempel di sini.</p><ActionForm action={openInvitation}><Field label="Tautan undangan" name="link" required autoComplete="off" /><div><Submit>Lanjutkan</Submit></div></ActionForm><p className="mt-8 text-sm text-muted">Belum menerima undangan? Pendaftaran terbuka tidak tersedia. Hubungi RTI Institute melalui halaman utama.</p></div></PublicShell>;
}
