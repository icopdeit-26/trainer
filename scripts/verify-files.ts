// Memastikan setiap berkas terenkripsi masih dapat dibuka dengan FIELD_ENCRYPTION_KEY yang tersimpan, dan isinya tidak berubah.
// Dipakai setelah pemulihan cadangan. Hanya membaca, dan tidak mencetak isi berkas.
import { asc, gt } from "drizzle-orm";
import { asSystem, closeDb } from "@/db/client";
import { files } from "@/db/schema";
import { sha256 } from "@/lib/crypto";
import { readFile } from "@/lib/files";

async function main() {
  let last = "00000000-0000-0000-0000-000000000000", n = 0; const bad: string[] = [];
  for (;;) {
    const ids = await asSystem((db) => db.select({ id: files.id, sha: files.sha256 }).from(files).where(gt(files.id, last)).orderBy(asc(files.id)).limit(50));
    if (!ids.length) break;
    for (const f of ids) { n++; last = f.id; try { const r = await asSystem((db) => readFile(db, f.id)); if (!r || sha256(r.content) !== f.sha) bad.push(f.id); } catch { bad.push(f.id); } }
  }
  console.log(`${n} berkas diperiksa, ${bad.length} gagal.`);
  if (bad.length) { console.error(bad.join("\n")); process.exitCode = 1; }
}
main().catch((e: Error) => { console.error(e.message); process.exitCode = 1; }).finally(closeDb);
