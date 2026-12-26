import { desc, eq } from "drizzle-orm";
import { asSystem } from "@/db/client";
import { trainerInvoices, trainerProfiles } from "@/db/schema";
import { deny, PRIVATE } from "@/lib/http";
import { authentic, isEnabled } from "@/lib/integration";

/** Status tagihan untuk pelaporan RTICORE. Rekening dan data pajak tidak ikut dikirim. */
export async function GET(request: Request) {
  if (!process.env.INTEGRATION_API_SECRET || !authentic("rticore", request.headers, "")) return deny(401);
  return asSystem(async (db) => ((await isEnabled(db, "rticore")) ? Response.json({ invoices: await db.select({ invoiceNo: trainerInvoices.invoiceNo, trainerNo: trainerProfiles.trainerNo, status: trainerInvoices.status, gross: trainerInvoices.gross, reimbursement: trainerInvoices.reimbursement, net: trainerInvoices.net, createdAt: trainerInvoices.createdAt }).from(trainerInvoices).innerJoin(trainerProfiles, eq(trainerProfiles.id, trainerInvoices.trainerId)).orderBy(desc(trainerInvoices.createdAt)).limit(1000) }, { headers: PRIVATE }) : Response.json({ error: "integration_disabled" }, { status: 403, headers: PRIVATE })));
}
