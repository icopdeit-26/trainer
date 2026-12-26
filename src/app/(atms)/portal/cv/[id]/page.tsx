import { desc, eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { AiReview } from "@/components/ai-review";
import { CvEditor } from "@/components/cv-editor";
import { CvView } from "@/components/cv-view";
import { ActionForm, ConfirmAction, Submit } from "@/components/forms";
import { Area, Facts, PageHead, Panel, Table } from "@/components/ui";
import { trainerCvApprovals } from "@/db/schema";
import { recentJobs } from "@/lib/ai/gateway";
import { asActor, requireTrainer } from "@/lib/auth";
import { hasConsent } from "@/lib/consent";
import { contentOf, cvFacts, loadCv, metaOf } from "@/lib/cv";
import { fileLink } from "@/lib/files";
import { uuidOr404 } from "@/lib/http";
import { fmtDateTime, label } from "@/lib/labels";
import { aiCv, decideMyCv, dropMyCv, editMyCv, lockMyCv, reviewMine } from "../../actions";

export default async function MyCv({ params }: { params: Promise<{ id: string }> }) {
  const a = await requireTrainer(), id = uuidOr404((await params).id);
  const d = await asActor(a, async (db) => ({ r: await loadCv(db, id), log: await db.select().from(trainerCvApprovals).where(eq(trainerCvApprovals.cvVersionId, id)).orderBy(desc(trainerCvApprovals.createdAt)), jobs: (await recentJobs(db, { subjectId: id })).filter((j) => j.status === "awaiting_review"), ai: await hasConsent(db, a.trainerId, "ai_processing") }));
  if (!d.r || d.r.status === "discarded") notFound();
  const r = d.r, c = contentOf(r), m = metaOf(r), photo = r.photoFileId ? fileLink(r.photoFileId, a.userId) : null;
  return (
    <><PageHead title={r.cvNo} back={{ href: "/portal/cv", label: "CV saya" }} intro={label(r.kind)}><a className="btn btn-line btn-sm" href={`/api/cv/${id}/pdf`}>Unduh PDF</a><a className="btn btn-line btn-sm" href={`/api/cv/${id}/docx`}>Unduh DOCX</a></PageHead>
      {r.status === "awaiting_trainer" && <Panel title="Keputusan Anda" note="CV ini hanya dapat dipakai setelah Anda setujui. Isinya terkunci pada versi yang Anda lihat di bawah."><ActionForm action={decideMyCv} className="grid gap-4"><input type="hidden" name="id" value={id} /><Area label="Catatan" name="note" rows={3} hint="Wajib bila Anda meminta revisi atau menolak." /><div className="flex flex-wrap gap-3"><Submit name="decision" value="approved">Setujui CV</Submit><Submit name="decision" value="revision_requested" className="btn btn-line">Minta revisi</Submit><Submit name="decision" value="declined" className="btn btn-bad">Tolak</Submit></div></ActionForm></Panel>}
      {r.status === "draft" && <div className="mb-8 flex flex-wrap items-start gap-3"><ActionForm action={lockMyCv}><input type="hidden" name="id" value={id} /><Submit>Kunci untuk disetujui</Submit></ActionForm>{d.ai && <><ActionForm action={aiCv}><input type="hidden" name="id" value={id} /><input type="hidden" name="useCase" value="cv_polish" /><Submit className="btn btn-line">Rapikan dengan Claude</Submit></ActionForm>{r.language === "en" && <ActionForm action={aiCv}><input type="hidden" name="id" value={id} /><input type="hidden" name="useCase" value="cv_translate" /><Submit className="btn btn-line">Terjemahkan dengan Claude</Submit></ActionForm>}</>}<ConfirmAction action={dropMyCv} fields={{ id }} trigger="Buang draf" className="btn btn-bad" title="Buang draf" text="Draf ini tidak dapat dipulihkan." confirm="Buang" /></div>}
      {d.jobs.length > 0 && <div className="mb-8"><AiReview jobs={d.jobs} action={reviewMine} /></div>}
      <CvView c={c} m={m} photo={photo} />
      {r.status === "draft" && <div className="mt-10"><Panel title="Sunting draf" note="Untuk menambah pengalaman baru, tambahkan di profil lalu buat CV baru."><CvEditor id={id} c={c} m={m} action={editMyCv} /></Panel></div>}
      <div className="mt-10"><Panel title="Dokumen"><Facts items={cvFacts(r)} /></Panel>{d.log.length > 0 && <Panel title="Riwayat keputusan" flush><Table rows={d.log} empty="" columns={[{ head: "Keputusan", cell: (x) => label(x.decision) }, { head: "Catatan", cell: (x) => x.note ?? "–" }, { head: "Waktu", cell: (x) => fmtDateTime(x.createdAt) }]} /></Panel>}</div></>
  );
}
