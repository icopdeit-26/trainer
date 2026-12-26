import { spawnSync } from "node:child_process";

// Server build Hostinger punya banyak CPU tetapi batas proses/thread yang rendah.
// Tanpa pembatasan ini, build Next.js dapat gagal dengan "OS can't spawn worker thread".
const env = {
  ...process.env,
  NEXT_BUILD_CPUS: process.env.NEXT_BUILD_CPUS || "1",
  TOKIO_WORKER_THREADS: process.env.TOKIO_WORKER_THREADS || "1",
  RAYON_NUM_THREADS: process.env.RAYON_NUM_THREADS || "1",
  UV_THREADPOOL_SIZE: process.env.UV_THREADPOOL_SIZE || "2",
  NEXT_TELEMETRY_DISABLED: process.env.NEXT_TELEMETRY_DISABLED || "1",
  NODE_OPTIONS: `${process.env.NODE_OPTIONS ?? ""} --require ./scripts/limit-build-cpus.cjs`.trim(),
};

const result = spawnSync(
  process.execPath,
  ["node_modules/next/dist/bin/next", "build", "--webpack"],
  { env, stdio: "inherit" },
);

if (result.error) {
  console.error("Gagal menjalankan next build:", result.error);
}
process.exit(result.status ?? 1);
