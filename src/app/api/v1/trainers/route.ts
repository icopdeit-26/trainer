import { asSystem } from "@/db/client";
import { deny, PRIVATE } from "@/lib/http";
import { authentic, isEnabled, publishedTrainers } from "@/lib/integration";

/** Dipanggil server rtiinstitute.id dengan tanda tangan atas isi kosong. Hanya trainer yang menyetujui publikasi. */
export async function GET(request: Request) {
  if (!process.env.INTEGRATION_API_SECRET || !authentic("rtiinstitute", request.headers, "")) return deny(401);
  return asSystem(async (db) => ((await isEnabled(db, "rtiinstitute")) ? Response.json({ trainers: await publishedTrainers(db) }, { headers: PRIVATE }) : Response.json({ error: "integration_disabled" }, { status: 403, headers: PRIVATE })));
}
