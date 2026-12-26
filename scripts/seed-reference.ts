import { asSystem, closeDb } from "@/db/client";
import { seedReference } from "@/lib/reference-data";

asSystem(seedReference).then(() => console.log("Data referensi terpasang.")).catch((e: Error) => { console.error(e.message); process.exitCode = 1; }).finally(closeDb);
