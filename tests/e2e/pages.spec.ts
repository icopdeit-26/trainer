import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { as } from "./helpers";

const PUBLIC = ["/", "/daftar", "/trainer", "/undangan", "/privasi", "/masuk", "/lupa-sandi", "/undangan/tautan-yang-tidak-berlaku-123"];
const PORTAL = ["/portal", "/portal/profil/pribadi", "/portal/profil/karier", "/portal/profil/kompetensi", "/portal/profil/preferensi", "/portal/profil/persetujuan", "/portal/profil/kirim", "/portal/cv", "/portal/proposal", "/portal/persetujuan", "/portal/jadwal", "/portal/penugasan", "/portal/kontrak", "/portal/honorarium", "/portal/evaluasi", "/portal/pengembangan", "/portal/materi", "/portal/privasi", "/portal/akun", "/portal/bantuan"];
const STAFF: Record<string, string[]> = {
  admin: ["/app", "/app/undangan", "/app/trainer", "/app/data/contracts", "/app/data/contracts/baru", "/app/nda", "/app/data/assets", "/app/data/development", "/app/data/competencies", "/app/notifikasi", "/app/penugasan"],
  super: ["/app", "/app/pengguna", "/app/pengguna/baru", "/app/pengaturan", "/app/integrasi", "/app/audit", "/app/ai", "/app/insiden", "/app/akun"], bd: ["/app/data/requirements", "/app/data/requirements/baru", "/app/proposal"], dpo: ["/app/privasi", "/app/data/registers", "/app/data/notices", "/app/data/retention"], finance: ["/app/keuangan", "/app/data/fees"], approver: ["/app/evaluasi"],
};
async function check(page: import("@playwright/test").Page, path: string, sizes: [number, number][]) {
  for (const [width, height] of sizes) {
    await page.setViewportSize({ width, height }); const r = await page.goto(path); expect(r!.status(), path).toBeLessThan(400);
    const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth); expect(over, `${path} melebar ${over}px pada ${width}`).toBeLessThanOrEqual(0);
  }
  const axe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze();
  expect(axe.violations.map((v) => `${path} ${v.id}: ${v.nodes.slice(0, 2).map((n) => `${n.target.join(" ")} ${n.failureSummary?.split("\n")[1] ?? ""}`).join(" | ")}`)).toEqual([]);
}
const SIZES: [number, number][] = [[1366, 850], [820, 1180], [375, 780]];
test("halaman publik", async ({ page }) => { const errors: string[] = []; page.on("pageerror", (e) => errors.push(e.message)); page.on("console", (m) => { if (m.type() === "error" && !/Failed to load/.test(m.text())) errors.push(m.text()); }); for (const p of PUBLIC) await check(page, p, SIZES); expect(errors).toEqual([]); });
test("portal trainer", async ({ browser }) => { const { page, problems } = await as(browser, "ratna"); for (const p of PORTAL) await check(page, p, SIZES); await page.goto("/portal/cv"); await page.getByRole("link", { name: /^CV-/ }).first().click(); await page.waitForURL(/cv\/[0-9a-f-]{36}/); await check(page, new URL(page.url()).pathname, SIZES); expect(problems).toEqual([]); });
for (const [who, paths] of Object.entries(STAFF)) test(`halaman staf: ${who}`, async ({ browser }) => { const { page, problems } = await as(browser, who); for (const p of paths) await check(page, p, SIZES); expect(problems).toEqual([]); });
test("rincian trainer, matching, dan header keamanan", async ({ browser, request }) => {
  const { page } = await as(browser, "pm"); await page.goto("/app/trainer"); await page.getByRole("link", { name: "Arief Nugroho" }).click(); await page.waitForURL(/trainer\/[0-9a-f-]{36}/); const base = new URL(page.url()).pathname; for (const t of ["profil", "kompetensi", "jadwal", "kinerja", "kontrak", "riwayat"]) await check(page, `${base}?bagian=${t}`, SIZES);
  const r = await request.get("/trainer"); const h = r.headers(); expect(h["content-security-policy"]).toContain("object-src 'none'"); expect(h["content-security-policy"]).not.toContain("unsafe"); expect(h["x-frame-options"]).toBe("SAMEORIGIN"); expect(h["x-powered-by"]).toBeUndefined();
  for (const [path, status] of [["/api/files/00000000-0000-0000-0000-000000000000", 401], ["/api/cv/00000000-0000-0000-0000-000000000000/pdf", 401], ["/api/export/trainer", 401], ["/api/v1/trainers", 401], ["/api/ready", 200]] as const) expect((await request.get(path)).status(), path).toBe(status);
  expect((await request.post("/api/internal/jobs")).status()).toBe(404);
});
