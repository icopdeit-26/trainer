import path from "node:path";
import { defineConfig } from "vitest/config";
export default defineConfig({
  resolve: { alias: { "@": path.resolve("src"), "server-only": path.resolve("tests/atms/server-only.ts") } },
  test: { include: ["tests/atms/**/*.test.ts"], globalSetup: ["tests/atms/global-setup.ts"], setupFiles: ["tests/atms/env.ts"], fileParallelism: false, testTimeout: 60_000, hookTimeout: 120_000 },
});
