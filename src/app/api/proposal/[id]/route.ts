import { asActor } from "@/lib/auth";
import { apiActor, deny, fileResponse, uuidOr404 } from "@/lib/http";
import { draftDocument } from "@/lib/proposals";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const id = uuidOr404((await params).id), actor = await apiActor("proposals.read");
  if (actor instanceof Response) return actor;
  const d = await asActor(actor, (db) => draftDocument(db, id));
  return d ? fileResponse(d.pdf, `${d.x.p.proposalNo}-DRAF.pdf`, "application/pdf", true) : deny();
}
