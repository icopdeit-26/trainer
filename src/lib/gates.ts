import "server-only";
import { sql } from "drizzle-orm";
import type { Db } from "@/db/client";
import { env } from "./env";
import { UserError } from "./errors";
import { getSettings } from "./settings";

export type Gate = { code: string; ok: boolean; label: string; owner: string; blocks: "undangan" | "ai" | "rilis" };
/** Syarat tata kelola yang dihitung dari keadaan nyata. Tidak ada yang dapat dicentang manual. */
export async function gates(db: Db): Promise<Gate[]> {
  const cfg = await getSettings(db);
  const { rows } = await db.execute<{ g: { approved: string[]; notice: boolean; roles: number; validated: number } }>(sql`select governance_state() g`), g = rows[0]!.g, approved = new Set(g.approved);
  return [
    { code: "notice", ok: g.notice, label: "Pemberitahuan privasi sudah diterbitkan", owner: "DPO dan Legal", blocks: "undangan" },
    { code: "contact", ok: cfg["org.privacy_contact"].trim().length > 0, label: "Kontak petugas pelindungan data sudah diisi", owner: "Super Admin", blocks: "undangan" },
    { code: "hosting", ok: approved.has("TRANSFER-HOSTING"), label: "Penilaian transfer data untuk hosting dan email sudah disetujui", owner: "DPO dan Management", blocks: "undangan" },
    { code: "database", ok: approved.has("TRANSFER-DATABASE"), label: "Penilaian transfer data untuk database sudah disetujui", owner: "DPO dan Management", blocks: "undangan" },
    { code: "anthropic", ok: approved.has("TRANSFER-ANTHROPIC"), label: "Penilaian transfer data untuk Claude API sudah disetujui", owner: "DPO dan Management", blocks: "ai" },
    { code: "dpia", ok: approved.has("DPIA-ATMS"), label: "Penilaian dampak (DPIA) sudah disetujui", owner: "DPO dan Management", blocks: "ai" },
    { code: "aikey", ok: Boolean(process.env.ANTHROPIC_API_KEY), label: "Kunci API Anthropic terpasang di server", owner: "Super Admin", blocks: "ai" },
    { code: "aion", ok: cfg["ai.enabled"] === "on", label: "Claude AI dinyalakan", owner: "Super Admin", blocks: "ai" },
    { code: "smtp", ok: env.smtp() !== null, label: "SMTP RTI Institute terhubung", owner: "Super Admin", blocks: "rilis" },
    { code: "scanner", ok: Boolean(process.env.CLAMD_ADDRESS), label: "Pemindai malware ClamAV terhubung", owner: "Super Admin", blocks: "rilis" },
    { code: "roles", ok: g.roles === 5, label: "Lima peran kunci terisi: Admin, Verifier, Approver, Finance, DPO", owner: "Super Admin", blocks: "rilis" },
    { code: "retention", ok: g.validated >= 4, label: "Kebijakan retensi sudah divalidasi", owner: "DPO dan Legal", blocks: "rilis" },
  ];
}
export async function requireGates(db: Db, kind: Gate["blocks"]) {
  const missing = (await gates(db)).filter((g) => g.blocks === kind && !g.ok);
  if (missing.length) throw new UserError(`Belum dapat dijalankan. ${missing.map((g) => `${g.label}: belum terpenuhi.`).join(" ")}`);
}
