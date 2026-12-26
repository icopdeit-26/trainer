import { Steps } from "@/components/profile-steps";
import { and, desc, eq, isNull } from "drizzle-orm";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AiReview } from "@/components/ai-review";
import { Autosave } from "@/components/autosave";
import { ActionForm, ConfirmAction, Submit } from "@/components/forms";
import { Cell } from "@/components/record-cell";
import { RecordForm } from "@/components/record-form";
import { Badge, Bar, Field, PageHead, Panel, Select, Table } from "@/components/ui";
import { trainerDocuments } from "@/db/schema";
import { recentJobs } from "@/lib/ai/gateway";
import { asActor, requireTrainer } from "@/lib/auth";
import { consentStates } from "@/lib/consent";
import { fileLink } from "@/lib/files";
import { fmtDateTime, label } from "@/lib/labels";
import { completeness, loadProfile, PERSONAL, PREFERENCES, STEPS } from "@/lib/onboarding";
import { listRecords, refLabels } from "@/lib/records";
import { RESOURCES } from "@/lib/resources";
import { aiSummary, consent, removeItem, reviewMine, savePersonal, savePreferences, submitForReview, uploadDocument } from "../../actions";

export default async function ProfileStep({ params }: { params: Promise<{ step: string }> }) {
  const a = await requireTrainer(), { step } = await params, at = STEPS.findIndex((s) => s.key === step), s = STEPS[at];
  if (!s) notFound();
  const d = await asActor(a, async (db) => {
    const def = s.list ? RESOURCES[s.list]! : null, rows = def ? (await listRecords(db, a, s.list!, { size: 100, trainerId: a.trainerId })).rows : [];
    return { p: (await loadProfile(db, a.trainerId))!, c: await completeness(db, a.trainerId), def, rows, refs: def ? await refLabels(db, def, rows, def.fields) : {}, consents: await consentStates(db, a.trainerId), docs: await db.select().from(trainerDocuments).where(and(eq(trainerDocuments.trainerId, a.trainerId), isNull(trainerDocuments.deletedAt))).orderBy(desc(trainerDocuments.createdAt)), jobs: (await recentJobs(db, { trainerId: a.trainerId })).filter((j) => j.useCase === "professional_summary" && j.status === "awaiting_review") };
  });
  const editable = !["rejected", "inactive"].includes(d.p.status), next = STEPS[at + 1], bad = new Set(d.c.missing.map((m) => m.step)), ai = d.consents.find((c) => c.purpose === "ai_processing")!.active;
  const go = <div className="mt-8 flex flex-wrap justify-between gap-3 border-t border-line pt-5">{at > 0 ? <Link className="btn btn-line" href={`/portal/profil/${STEPS[at - 1]!.key}`}>Sebelumnya</Link> : <span />}{next && <Link className="btn btn-line" href={`/portal/profil/${next.key}`}>Berikutnya: {next.title}</Link>}</div>;
  return (
    <>
      <PageHead title="Profil profesional" intro={<span className="inline-flex items-center gap-3">{d.p.trainerNo} <Badge value={d.p.status} /></span>} />
      <div className="mb-5 max-w-md"><Bar value={d.c.percent} label="Kelengkapan" /></div>
      <Steps items={STEPS.map((x) => ({ href: `/portal/profil/${x.key}`, title: x.title, current: x.key === step, done: !bad.has(x.key) && x.key !== "kirim" }))} />
      {d.p.status === "revision_required" && d.p.reviewNote && <p className="notice notice-warn mb-6"><strong>Catatan peninjau:</strong> {d.p.reviewNote}</p>}
      {!editable && <p className="notice notice-warn mb-6">Profil ini tidak dapat diubah saat ini. Hubungi RTI Institute bila ada data yang perlu diperbaiki.</p>}
      {s.key === "pribadi" && <><Panel title="Data diri" note="Kolom bertanda bintang wajib diisi. Kami tidak meminta NIK, tanggal lahir, atau data keluarga."><RecordForm fields={PERSONAL} options={{}} record={{ ...d.p, version: d.p.version }} action={savePersonal} submit="Simpan" extra={<Autosave step="pribadi" />} /></Panel>
        {ai && <Panel title="Bantuan Claude" note="Menyusun usulan headline dan ringkasan dari data yang sudah Anda isi."><ActionForm action={aiSummary}><div><Submit className="btn btn-line">Usulkan ringkasan</Submit></div></ActionForm><div className="mt-5"><AiReview jobs={d.jobs} action={reviewMine} /></div></Panel>}</>}
      {s.key === "preferensi" && <Panel title="Preferensi mengajar"><RecordForm fields={PREFERENCES} options={{}} record={{ ...d.p, version: d.p.version }} action={savePreferences} submit="Simpan" extra={<Autosave step="preferensi" />} /></Panel>}
      {d.def && <Panel title={d.def.title} note={d.def.intro} flush action={editable ? <Link className="btn btn-primary btn-sm" href={`/portal/profil/${step}/baru`}>Tambah {d.def.one}</Link> : undefined}>
        <Table rows={d.rows} empty={`Belum ada ${d.def.one}.`} columns={[...d.def.fields.filter((f) => f.list).slice(0, 5).map((f) => ({ head: f.label, cell: (r: (typeof d.rows)[number]) => <Cell field={f} value={r[f.name]} refs={d.refs} /> })), ...(d.def.verify ? [{ head: "Verifikasi", cell: (r: (typeof d.rows)[number]) => <><Badge value={String(r.verificationStatus)} />{r.verificationNote ? <span className="block text-sm text-muted">{String(r.verificationNote)}</span> : null}</> }] : []), { head: "", cell: (r: (typeof d.rows)[number]) => editable ? <span className="flex flex-wrap gap-2"><Link className="btn btn-line btn-sm" href={`/portal/profil/${step}/${r.id}`}>Ubah</Link><ConfirmAction action={removeItem} fields={{ id: r.id, resource: s.list! }} trigger="Hapus" title="Hapus dari profil" text="Data ini tidak lagi dipakai di CV berikutnya. CV yang sudah disetujui tidak berubah." confirm="Hapus" /></span> : null }]} /></Panel>}
      {["pendidikan", "sertifikasi", "pelatihan"].includes(s.key) && <Panel title="Dokumen pendukung" note="Opsional. Berkas disimpan terenkripsi dan hanya dibuka petugas verifikasi." flush><Table rows={d.docs.filter((x) => x.classification === "professional")} empty="Belum ada dokumen." columns={[{ head: "Dokumen", cell: (r) => <a className="font-semibold text-royal underline" href={fileLink(r.fileId, a.userId)}>{r.title}</a> }, { head: "Jenis", cell: (r) => label(r.kind) }, { head: "Diunggah", cell: (r) => fmtDateTime(r.createdAt) }]} />
        <ActionForm action={uploadDocument} clear className="mt-4 grid items-end gap-4 md:grid-cols-[1fr_1fr_auto]" label="Unggah dokumen"><Select name="kind" label="Jenis" options={[["cv_legacy", "CV lama"], ["degree", "Ijazah"], ["certificate", "Sertifikat"], ["evidence", "Bukti pengalaman"], ["other", "Lainnya"]]} /><Field label="Berkas" name="file" type="file" accept=".pdf,.docx,.png,.jpg,.jpeg" required /><Submit className="btn btn-line">Unggah</Submit></ActionForm></Panel>}
      {s.key === "persetujuan" && <Panel title="Persetujuan opsional" note="Setiap tujuan ditanyakan terpisah. Menolak tidak memengaruhi onboarding Anda.">{d.consents.filter((c) => c.optional).map((c) => <ConsentRow key={c.purpose} c={c} />)}</Panel>}
      {s.key === "kirim" && <Panel title="Periksa dan kirim">{d.c.missing.length > 0 && <><p>Bagian yang belum terisi:</p><ul className="my-3 grid gap-1">{d.c.missing.map((m) => <li key={m.label}><Link className="font-semibold text-royal underline" href={`/portal/profil/${m.step}`}>{m.label}</Link>{m.required ? " (wajib)" : " (disarankan)"}</li>)}</ul></>}
        {["onboarding", "revision_required"].includes(d.p.status) ? <ActionForm action={submitForReview} className="grid gap-4"><p>Setelah dikirim, tim RTI Institute memeriksa profil dan dokumen Anda. Anda tetap dapat memperbarui data.</p><div><Submit disabled={d.c.missing.some((m) => m.required)}>Kirim untuk diperiksa</Submit></div></ActionForm> : <p className="notice">Profil Anda berstatus <strong>{label(d.p.status).toLowerCase()}</strong>. Tidak ada yang perlu dikirim.</p>}</Panel>}
      {go}
    </>
  );
}
function ConsentRow({ c }: { c: Awaited<ReturnType<typeof consentStates>>[number] }) {
  return <div className="flex flex-wrap items-start justify-between gap-4 border-b border-line py-5 last:border-0"><div className="max-w-2xl"><h3 className="text-xl">{c.title}</h3><p className="mt-1">{c.body}</p><p className="mt-1 text-sm text-muted">{c.last ? `${c.active ? "Anda menyetujui" : c.withdrawnAt ? "Anda menarik persetujuan" : "Anda tidak menyetujui"}, ${fmtDateTime(c.withdrawnAt ?? c.last.createdAt)}` : "Belum dijawab"}</p></div>
    <div className="flex gap-2">{!c.active && <ActionForm action={consent} label={`Setujui ${c.title}`}><input type="hidden" name="purpose" value={c.purpose} /><input type="hidden" name="decision" value="granted" /><Submit className="btn btn-primary btn-sm">Setuju</Submit></ActionForm>}{!c.last && <ActionForm action={consent} label={`Tolak ${c.title}`}><input type="hidden" name="purpose" value={c.purpose} /><input type="hidden" name="decision" value="declined" /><Submit className="btn btn-line btn-sm">Tidak setuju</Submit></ActionForm>}{c.active && <Link className="btn btn-line btn-sm" href="/portal/persetujuan">Tarik</Link>}</div></div>;
}
