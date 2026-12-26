import type { Metadata } from "next";
import Link from "next/link";
import { asSystem } from "@/db/client";
import { Notice } from "@/components/notice";
import { PublicShell } from "@/components/public-shell";
import { currentNotice } from "@/lib/consent";
import { fmtDate } from "@/lib/labels";
import { getSettings } from "@/lib/settings";

export const metadata: Metadata = { title: "Pemberitahuan privasi" };
export default async function PrivacyPage({ searchParams }: { searchParams: Promise<{ lang?: string }> }) {
  const en = (await searchParams).lang === "en", { n, cfg } = await asSystem(async (db) => ({ n: await currentNotice(db), cfg: await getSettings(db) }));
  return (
    <PublicShell><article lang={en ? "en" : "id"} className="mx-auto max-w-3xl px-5 py-10 sm:py-14">
      <h1 className="text-4xl">{n?.title ?? "Pemberitahuan privasi"}</h1>
      {n ? <><p className="mt-3 text-muted">Versi {n.noticeVersion}, berlaku sejak {fmtDate(n.publishedAt)}. <Link className="font-semibold text-royal underline" href={en ? "/privasi" : "/privasi?lang=en"}>{en ? "Baca dalam bahasa Indonesia" : "Read in English"}</Link></p><Notice body={(en && n.bodyEn) || n.body} />
        <h2 className="mt-9 text-2xl">{en ? "Controller and contact" : "Pengendali data dan kontak"}</h2><p className="mt-2">{cfg["org.controller"]}<br />{cfg["org.privacy_contact"]}</p></> : <p className="mt-4 text-muted">Naskah pemberitahuan privasi sedang ditinjau dan belum diterbitkan. Pendaftaran trainer dibuka setelah naskah terbit.</p>}
    </article></PublicShell>
  );
}
