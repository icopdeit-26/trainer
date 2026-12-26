// Contoh setiap template CV dan proposal dari data rekaan, untuk ditinjau tim. Hanya berjalan pada database lokal.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { asc, eq } from "drizzle-orm";
import { asSystem, closeDb } from "@/db/client";
import { proposalRecords, trainerProfiles } from "@/db/schema";
import { buildContent } from "@/lib/cv";
import { CV_KINDS, type CvLanguage } from "@/lib/cv-content";
import { cvPdf } from "@/lib/cv-pdf";
import { cvDocx } from "@/lib/docx";
import { env } from "@/lib/env";
import { draftDocument } from "@/lib/proposals";

if (!/@(localhost|127\.0\.0\.1)[:/]/.test(env.databaseUrl())) { console.error("Contoh dokumen hanya boleh dibuat dari database lokal."); process.exit(1); }
const out = process.argv[2] ?? "docs/contoh", photo = process.argv[3] ? readFileSync(process.argv[3]) : null;
async function main() {
  mkdirSync(out, { recursive: true });
  await asSystem(async (db) => {
    const [t] = await db.select().from(trainerProfiles).where(eq(trainerProfiles.status, "active")).orderBy(asc(trainerProfiles.trainerNo));
    const jobs: [(typeof CV_KINDS)[number], CvLanguage][] = [...CV_KINDS.map((k) => [k, "id"] as [(typeof CV_KINDS)[number], CvLanguage]), ["standard", "en"], ["standard", "bilingual"]];
    for (const [kind, language] of jobs) {
      const c = await buildContent(db, t!.id, kind, language, kind === "proposal" ? { client: "PT Bank Uji Nusantara", theme: "Enterprise Risk Management untuk pimpinan cabang", competencyIds: [] } : undefined);
      const m = { cvNo: "CV-CONTOH-V01", kind, language, updated: new Date(), draft: true }, name = `${out}/cv-${kind.replaceAll("_", "-")}-${language}`;
      writeFileSync(`${name}.pdf`, await cvPdf({ ...c, photo: Boolean(photo) }, m, photo)); writeFileSync(`${name}.docx`, cvDocx(c, m)); console.log(name);
    }
    const [p] = await db.select({ id: proposalRecords.id }).from(proposalRecords).limit(1);
    const doc = p && (await draftDocument(db, p.id)); if (doc) { writeFileSync(`${out}/proposal-id.pdf`, doc.pdf); console.log("proposal"); }
  });
}
main().catch((e: Error) => { console.error(e); process.exitCode = 1; }).finally(closeDb);
