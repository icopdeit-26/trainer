import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { CvView } from "@/components/cv-view";
import { ActionForm, Submit } from "@/components/forms";
import { Area, Badge, Facts, PageHead, Panel } from "@/components/ui";
import { proposalCvApprovals } from "@/db/schema";
import { asActor, requireTrainer } from "@/lib/auth";
import { consentText } from "@/lib/consent";
import { contentOf, loadCv, metaOf } from "@/lib/cv";
import { fileLink } from "@/lib/files";
import { uuidOr404 } from "@/lib/http";
import { fmtDate } from "@/lib/labels";
import { answerConsent } from "../../actions";

export default async function ConsentRequest({ params }: { params: Promise<{ id: string }> }) {
  const a = await requireTrainer(), id = uuidOr404((await params).id);
  const d = await asActor(a, async (db) => { const [q] = await db.select().from(proposalCvApprovals).where(eq(proposalCvApprovals.id, id)); return q ? { q, cv: (await loadCv(db, q.cvVersionId))!, text: await consentText(db, "proposal_cv") } : null; });
  if (!d) notFound();
  const { q, cv, text } = d;
  return (
    <><PageHead title="Penggunaan CV dalam proposal" back={{ href: "/portal/persetujuan", label: "Persetujuan" }} intro={<Badge value={q.status} />} />
      <Panel title="Yang akan dibagikan"><Facts items={[["Penerima", q.recipient], ["Tujuan", q.purpose], ["Versi CV", cv.cvNo], ["Berlaku sampai", fmtDate(q.expiresAt)], ["Informasi yang dibagikan", q.sharedInfo], ["Cara menarik persetujuan", "Buka halaman Persetujuan, lalu pilih Tarik. Berlaku seketika."]]} /></Panel>
      <CvView c={contentOf(cv)} m={metaOf(cv)} photo={cv.photoFileId ? fileLink(cv.photoFileId, a.userId) : null} />
      {q.status === "requested" && <div className="mt-10"><Panel title="Keputusan Anda"><ActionForm action={answerConsent} className="grid gap-5"><input type="hidden" name="id" value={id} /><p>{text.body}</p><Area label="Catatan" name="note" rows={3} hint="Wajib bila Anda meminta revisi atau menolak." /><div className="flex flex-wrap gap-3"><Submit name="decision" value="approved">Approve</Submit><Submit name="decision" value="revision" className="btn btn-line">Request revision</Submit><Submit name="decision" value="declined" className="btn btn-bad">Decline</Submit></div></ActionForm></Panel></div>}</>
  );
}
