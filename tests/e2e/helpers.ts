import { existsSync, mkdirSync } from "node:fs";
import { expect, type Browser, type BrowserContext, type Page } from "@playwright/test";
import { Secret, TOTP } from "otpauth";

export const PASSWORD = "uji-lokal-merpati-biru-77";
const AUTH = "test-results-auth";
export async function signIn(page: Page, key: string) {
  await page.goto("/masuk");
  await page.getByLabel("Email").fill(`${key}@uji.example.invalid`);
  await page.getByLabel("Kata sandi", { exact: true }).fill(PASSWORD);
  await page.getByRole("button", { name: "Masuk", exact: true }).click();
  await page.waitForURL(/\/(masuk\/mfa|portal|app)/);
  if (!page.url().includes("/masuk/mfa")) return;
  const secret = await page.locator("code").first().innerText();
  await page.getByLabel(/Kode 6 digit/).fill(new TOTP({ secret: Secret.fromBase32(secret.trim()) }).generate());
  await page.getByRole("button", { name: "Verifikasi", exact: true }).click();
  await expect(page.getByRole("status")).toContainText("Simpan kode pemulihan");
  await expect(page.getByRole("status").locator("li")).toHaveCount(10);
  await page.goto("/masuk");
  await page.waitForURL(/\/app/);
}
/** Setiap akun masuk sekali lewat formulir asli, lalu sesinya dipakai ulang karena satu kode TOTP tidak boleh dipakai dua kali. */
export async function as(browser: Browser, key: string, options: Parameters<Browser["newContext"]>[0] = {}) {
  const state = `${AUTH}/${key}.json`, known = existsSync(state);
  const context = await browser.newContext({ baseURL: "http://localhost:3000", locale: "id-ID", timezoneId: "Asia/Jakarta", ...options, storageState: known ? state : undefined });
  const page = await context.newPage();
  const problems: string[] = [];
  page.on("pageerror", (e) => problems.push(`${page.url()} ${e.message}`));
  page.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) problems.push(`${page.url()} ${m.text()}`); });
  if (!known) { await signIn(page, key); mkdirSync(AUTH, { recursive: true }); await context.storageState({ path: state }); }
  return { page, context, problems };
}
export const confirm = async (page: Page, name: string | RegExp, reason?: string) => { const d = page.locator("dialog[open]"); if (reason) await d.getByRole("textbox").fill(reason); await d.getByRole("button", { name }).click(); await expect(d).toHaveCount(0); };
/** Tombol hilang karena tindakannya selesai, bukan karena labelnya sedang berubah menjadi "Memproses…". */
export const gone = async (page: Page, name: string | RegExp) => { const b = page.getByRole("button", { name }); await expect(b).toHaveCount(0); await expect(page.getByText("Memproses…")).toHaveCount(0); await expect(b).toHaveCount(0); };
