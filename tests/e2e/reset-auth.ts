import { rmSync } from "node:fs";
/** Sesi uji disimpan di berkas agar tetap berlaku saat worker diganti, lalu dibuang pada setiap putaran baru. */
export default function reset() { rmSync("test-results-auth", { recursive: true, force: true }); }
