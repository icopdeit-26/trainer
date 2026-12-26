import { desc } from "drizzle-orm";
import Link from "next/link";
import { ActionForm, Submit } from "@/components/forms";
import { Area, Badge, Field, PageHead, Panel, Select, Table } from "@/components/ui";
import { aiProcessingJobs, dataSubjectRequests, profileReviews } from "@/db/schema";
import { asActor, requireTrainer } from "@/lib/auth";
import { USE_CASES, type UseCaseCode } from "@/lib/ai/use-cases";
import { fmtDateTime, label } from "@/lib/labels";
import { DSR_KINDS } from "@/lib/privacy";
import { ask } from "../actions";

export default async function PrivacyCenter() {
  const a = await requireTrainer(), d = await asActor(a, async (db) => ({ cases: await db.select().from(dataSubjectRequests).orderBy(desc(dataSubjectRequests.createdAt)), ai: await db.select().from(aiProcessingJobs).orderBy(desc(aiProcessingJobs.createdAt)).limit(20), reviews: await db.select().from(profileReviews).orderBy(desc(profileReviews.createdAt)).limit(5) }));
  return (
    <><PageHead title="Pusat privasi" intro={<>Hak Anda atas data pribadi menurut UU Nomor 27 Tahun 2022. Baca juga <Link className="font-semibold text-royal underline" href="/privasi">pemberitahuan privasi</Link>.</>}><Link className="btn btn-line btn-sm" href="/portal/persetujuan">Kelola persetujuan</Link></PageHead>
      <Panel title="Salinan data saya" note="Berisi seluruh data Anda, termasuk hasil matching dan pemrosesan AI, dalam format JSON yang dapat dibaca sistem lain. Masukkan kata sandi untuk memastikan ini Anda."><form method="post" action="/api/privasi/salinan" className="grid max-w-md gap-4"><Field label="Kata sandi" name="password" type="password" autoComplete="current-password" required /><div><button className="btn btn-primary">Unduh salinan data</button></div></form></Panel>
      <Panel title="Ajukan permintaan"><ActionForm action={ask} clear className="grid gap-5 md:max-w-2xl"><Select name="kind" label="Jenis permintaan" options={DSR_KINDS.map((k) => [k, label(k)])} /><Area label="Penjelasan" name="description" rows={4} hint="Sebutkan data yang dimaksud. Untuk penghapusan, dokumen kontrak, pajak, dan pembayaran tetap disimpan selama diwajibkan hukum." /><div><Submit>Kirim permintaan</Submit></div></ActionForm></Panel>
      <Panel title="Riwayat permintaan" flush><Table rows={d.cases} empty="Belum ada permintaan." columns={[{ head: "Kasus", cell: (r) => r.caseNo }, { head: "Jenis", cell: (r) => label(r.kind) }, { head: "Diterima", cell: (r) => fmtDateTime(r.createdAt) }, { head: "Batas respons", cell: (r) => fmtDateTime(r.dueAt) }, { head: "Status", cell: (r) => <><Badge value={r.status} />{r.resolution && <span className="block text-sm text-muted">{r.resolution}</span>}</> }]} /></Panel>
      <Panel title="Pemrosesan oleh Claude AI" note="Catatan setiap kali data Anda diproses AI, beserta kolom yang dikirim." flush><Table rows={d.ai} empty="Data Anda belum pernah diproses AI." columns={[{ head: "Tujuan", cell: (r) => USE_CASES[r.useCase as UseCaseCode]?.label ?? r.useCase }, { head: "Data yang dikirim", cell: (r) => r.fieldsSent.join(", ") || "Tidak ada, permintaan diblokir" }, { head: "Waktu", cell: (r) => fmtDateTime(r.createdAt) }, { head: "Status", cell: (r) => <Badge value={r.status} /> }]} /></Panel></>
  );
}
