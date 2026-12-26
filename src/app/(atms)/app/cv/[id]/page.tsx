import { desc, eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { AiReview } from "@/components/ai-review";
import { CvEditor } from "@/components/cv-editor";
import { CvView } from "@/components/cv-view";
import { ActionForm, ConfirmAction, Submit } from "@/components/forms";
import { Badge, Facts, PageHead, Panel, Table } from "@/components/ui";
import { trainerCvApprovals } from "@/db/schema";
import { recentJobs } from "@/lib/ai/gateway";
import { asActor, can, requirePerm } from "@/lib/auth";
import { hasConsent } from "@/lib/consent";
import { contentOf, cvFacts, loadCv, metaOf, unverifiedItems } from "@/lib/cv";
import { fileLink } from "@/lib/files";
import { uuidOr404 } from "@/lib/http";
import { fmtDateTime, label } from "@/lib/labels";
import { askClaude, dropCv, reviewClaude, saveCv, submitCv } from "../../actions";

export default async function CvDetail({ params }: { params: Promise<{ id: string }> }) {
  const a = await requirePerm("cv.read"), id = uuidOr404((await params).id);
  const d = await asActor(a, async (db) => { const r = await loadCv(db, id); return r ? { r, log: await db.select().from(trainerCvApprovals).where(eq(trainerCvApprovals.cvVersionId, id)).orderBy(desc(trainerCvApprovals.createdAt)), jobs: can(a, "ai.use") ? (await recentJobs(db, { subjectId: id })).filter((j) => j.status === "awaiting_review") : [], ai: await hasConsent(db, r.trainerId, "ai_processing") } : null; });
  if (!d || !Object.keys(contentOf(d.r)).length) notFound();
  const { r } = d, c = contentOf(r), m = metaOf(r), draft = r.status === "draft" && can(a, "cv.write"), gaps = unverifiedItems(c), uses = r.kind === "proposal" ? [["proposal_cv", "Sesuaikan dengan kebutuhan klien"]] : [["cv_polish", "Rapikan bahasa"]];
  if (r.language !== "id") uses.push(["cv_translate", "Terjemahkan"]);
  return (
    <><PageHead title={r.cvNo} back={r.proposalId && can(a, "proposals.read") ? { href: `/app/proposal/${r.proposalId}`, label: "Proposal" } : { href: `/app/trainer/${r.trainerId}?bagian=cv`, label: c.name }} intro={<span className="inline-flex gap-3">{label(r.kind)} <Badge value={r.status} /></span>}><a className="btn btn-line btn-sm" href={`/api/cv/${id}/pdf`}>Unduh PDF</a><a className="btn btn-line btn-sm" href={`/api/cv/${id}/docx`}>Unduh DOCX</a></PageHead>
      {gaps.length > 0 && <p className="notice notice-warn mb-6">{gaps.length} butir belum diverifikasi RTI Institute: {gaps.slice(0, 6).join(", ")}{gaps.length > 6 ? ", dan lainnya" : ""}.</p>}
      {draft && <div className="mb-7 flex flex-wrap gap-3"><ActionForm action={submitCv}><input type="hidden" name="id" value={id} /><Submit>Kirim ke trainer</Submit></ActionForm>{can(a, "ai.use") && d.ai && uses.map(([u, t]) => <ActionForm key={u} action={askClaude}><input type="hidden" name="useCase" value={u} /><input type="hidden" name="id" value={id} /><Submit className="btn btn-line">{t} dengan Claude</Submit></ActionForm>)}<ConfirmAction action={dropCv} fields={{ id }} trigger="Buang draf" className="btn btn-bad" title="Buang draf" text="Draf ini tidak dapat dipulihkan." confirm="Buang" />{!d.ai && <p className="self-center text-sm text-muted">Trainer tidak menyetujui pemrosesan AI. Sunting secara manual.</p>}</div>}
      {d.jobs.length > 0 && <div className="mb-8"><AiReview jobs={d.jobs} action={reviewClaude} /></div>}
      <CvView c={c} m={m} photo={r.photoFileId ? fileLink(r.photoFileId, a.userId) : null} />
      <div className="mt-10">{draft && <Panel title="Sunting draf" note="Hanya redaksi dan pilihan butir. Fakta baru harus ditambahkan trainer di profilnya."><CvEditor id={id} c={c} m={m} action={saveCv} /></Panel>}<Panel title="Dokumen"><Facts items={[...cvFacts(r), ["Catatan sumber", r.sourceNote ?? "Data terstruktur profil"]]} /></Panel>{d.log.length > 0 && <Panel title="Keputusan trainer" flush><Table rows={d.log} empty="" columns={[{ head: "Keputusan", cell: (x) => label(x.decision) }, { head: "Catatan", cell: (x) => x.note ?? "–" }, { head: "Waktu", cell: (x) => fmtDateTime(x.createdAt) }]} /></Panel>}</div></>
  );
}
