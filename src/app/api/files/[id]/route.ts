import { and, eq, inArray } from "drizzle-orm";
import { proposalRecords } from "@/db/schema";
import { audit } from "@/lib/audit";
import { asActor } from "@/lib/auth";
import { safeEqual, signLink } from "@/lib/crypto";
import { readFile } from "@/lib/files";
import { apiActor, deny, fileResponse, uuidOr404 } from "@/lib/http";
import { problems } from "@/lib/proposals";

/** Tautan bertanda tangan berlaku singkat dan terikat pada akun. RLS tetap memeriksa kewenangan pada setiap permintaan. */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const id = uuidOr404((await params).id), actor = await apiActor();
  if (actor instanceof Response) return actor;
  const q = new URL(request.url).searchParams, exp = Number(q.get("exp"));
  if (!Number.isInteger(exp) || exp < Date.now() / 60_000 || !safeEqual(q.get("sig") ?? "", signLink(id, actor.userId, exp))) return Response.json({ error: "Tautan sudah kedaluwarsa. Muat ulang halaman lalu coba lagi." }, { status: 403 });
  const f = await asActor(actor, async (db) => {
    const file = await readFile(db, id);
    if (!file) return null;
    if (file.classification === "proposal") {
      // Dokumen final yang belum dikirim tidak boleh dipakai bila persetujuan CV ditarik sesudahnya.
      const [p] = await db.select({ id: proposalRecords.id }).from(proposalRecords).where(and(eq(proposalRecords.status, "finalized"), inArray(proposalRecords.pdfFileId, [id])));
      const [d] = p ? [p] : await db.select({ id: proposalRecords.id }).from(proposalRecords).where(and(eq(proposalRecords.status, "finalized"), eq(proposalRecords.docxFileId, id)));
      if (d && (await problems(db, d.id)).length) return null;
    }
    if (file.classification !== "photo") await audit(db, actor, "file.open", "files", id, { classification: file.classification });
    return file;
  });
  return f ? fileResponse(f.content, f.name, f.mime === "application/zip" ? "application/octet-stream" : f.mime, f.mime.startsWith("image/") || f.mime === "application/pdf") : deny();
}
