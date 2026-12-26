import { audit } from "@/lib/audit";
import { asActor } from "@/lib/auth";
import { loadCv, renderCv } from "@/lib/cv";
import { cvPdf } from "@/lib/cv-pdf";
import { cvDocx } from "@/lib/docx";
import { readFile } from "@/lib/files";
import { apiActor, deny, fileResponse, uuidOr404 } from "@/lib/http";

const DOCX = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
/** Versi yang disetujui diambil dari potret tersimpan. Draf dirender saat diminta dan diberi tanda DRAF. */
export async function GET(_: Request, { params }: { params: Promise<{ id: string; format: string }> }) {
  const { id, format } = await params, actor = await apiActor();
  if (actor instanceof Response) return actor;
  if ((actor.scope === "staff" && !actor.perms.has("cv.read")) || !["pdf", "docx"].includes(format)) return deny();
  const out = await asActor(actor, async (db) => {
    const r = await loadCv(db, uuidOr404(id));
    if (!r || r.status === "discarded" || !Object.keys(r.content as object).length) return null;
    await audit(db, actor, "cv.download", "trainer_cv_versions", r.id, { cvNo: r.cvNo, format });
    const saved = format === "pdf" ? r.pdfFileId : r.docxFileId;
    if (saved) return { name: `${r.cvNo}.${format}`, content: (await readFile(db, saved))?.content };
    const { c, m, photo } = await renderCv(db, r);
    return { name: `${r.cvNo}-DRAF.${format}`, content: format === "pdf" ? await cvPdf(c, m, photo) : cvDocx(c, m) };
  });
  return out?.content ? fileResponse(out.content, out.name, format === "pdf" ? "application/pdf" : DOCX, format === "pdf") : deny();
}
