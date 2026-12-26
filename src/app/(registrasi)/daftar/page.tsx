import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { RegistrationForm } from "@/components/RegistrationForm";
import { getIntakeConfig } from "@/lib/intake";

export const metadata: Metadata = {
  title: "Form registrasi associate trainer",
  robots: { index: false, follow: true },
};

export default async function RegistrationPage() {
  await connection();
  if (getIntakeConfig()) return <RegistrationForm />;
  return (
    <main className="narrow form-body closed-page">
      <h1>Pendaftaran segera dibuka</h1>
      <p className="lead">Form online belum menerima isian. Pertanyaan bisa lewat WhatsApp <a href="https://wa.me/6287883336017">0878 8333 6017</a>.</p>
      <p><Link href="/">Kembali ke halaman utama</Link></p>
    </main>
  );
}
