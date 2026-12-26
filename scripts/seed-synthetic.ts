// Data rekaan untuk pengembangan, uji E2E, dan UAT. Ditolak di luar database lokal.
import { closeDb } from "@/db/client";
import { env } from "@/lib/env";
import { seedSynthetic } from "./synthetic";

if (!/@(localhost|127\.0\.0\.1)[:/]/.test(env.databaseUrl())) { console.error("Data sintetis hanya boleh dimuat ke database lokal."); process.exit(1); }
seedSynthetic().then((n) => console.log(n)).catch((e: Error) => { console.error(e); process.exitCode = 1; }).finally(closeDb);
