"use strict";

// Dimuat oleh scripts/build.mjs: membatasi jumlah CPU yang dilaporkan Node selama build.
const os = require("node:os");

const maxCpus = Math.max(1, Number.parseInt(process.env.NEXT_BUILD_CPUS || "1", 10) || 1);

const originalCpus = os.cpus.bind(os);
os.cpus = () => originalCpus().slice(0, maxCpus);

if (typeof os.availableParallelism === "function") {
  const originalParallelism = os.availableParallelism.bind(os);
  os.availableParallelism = () => Math.min(originalParallelism(), maxCpus);
}
