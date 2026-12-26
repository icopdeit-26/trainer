import { createServer, type Server } from "node:http";
import { expect, test } from "@playwright/test";

/** Form registrasi publik harus tetap berjalan setelah RTI-ATMS bergabung. Penerima tiruan menggantikan rtiinstitute.id; tidak ada data yang keluar dari mesin uji. */
let server: Server, received = "", auth = "";
test.beforeAll(async () => {
  server = createServer(async (request, response) => {
    const parts: Buffer[] = []; for await (const c of request) parts.push(c as Buffer);
    received = Buffer.concat(parts).toString("latin1"); auth = request.headers.authorization ?? "";
    response.writeHead(201, { "Content-Type": "application/json" }).end(JSON.stringify({ registrationNumber: "TRN-UJI-0001" }));
  });
  await new Promise<void>((ok) => server.listen(4010, "127.0.0.1", ok));
});
test.afterAll(() => { server.close(); });

test("form registrasi publik terkirim dari ponsel", async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 390, height: 800 } }), page = await context.newPage(), errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message)); page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  const home = await page.goto("/");
  expect(home!.headers()["content-security-policy"]).toContain("frame-ancestors 'none'"); expect(home!.headers()["x-frame-options"]).toBe("DENY");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Ajarkan pengalaman perbankan Anda bersama RTI Institute");
  await page.getByRole("link", { name: "Mulai registrasi" }).first().click(); await expect(page).toHaveURL(/\/daftar/);
  await page.getByText("Ibu", { exact: true }).click();
  await page.getByLabel("Nama lengkap dan gelar").fill("Contoh Pendaftar, S.E."); await page.getByLabel("Alamat email").fill("contoh@example.invalid"); await page.getByLabel("Nomor WhatsApp").fill("0812 0000 0000"); await page.getByLabel("Kota tempat tinggal").fill("Bandung");
  await page.getByText("Purnabakti", { exact: true }).click(); await page.getByRole("button", { name: "Lanjut ke Keahlian" }).click();
  for (const name of ["Internal Audit", "Credit Audit", "Tatap muka"]) await page.getByRole("button", { name, exact: true }).click();
  await page.getByText("Advanced", { exact: true }).click(); await page.getByRole("button", { name: "Lanjut ke Pengalaman" }).click();
  await page.getByLabel("Lama bekerja di perbankan").fill("18"); await page.getByLabel("Jabatan", { exact: true }).fill("Kepala Divisi Audit Intern"); await page.getByLabel("Dari tahun").fill("2015"); await page.getByText("Masih saya jabat sekarang").click();
  await page.getByLabel("Topik").fill("Audit intern berbasis risiko"); await page.getByLabel("Tahun", { exact: true }).fill("2025"); await page.getByRole("button", { name: "Lanjut ke Dokumen" }).click();
  await page.reload(); await expect(page.getByRole("heading", { level: 1 })).toHaveText("Dokumen");
  await page.getByRole("button", { name: "Lanjut ke Periksa" }).click();
  await page.locator("#statementConsent").check(); await page.locator("#dataConsent").check(); await page.getByRole("button", { name: "Kirim pendaftaran" }).click();
  await expect(page.getByText("TRN-UJI-0001")).toBeVisible();
  expect(auth).toBe(`Bearer ${"u".repeat(40)}`); expect(received).toContain("Contoh Pendaftar"); expect(received).toContain('"publicationConsent":false'); expect(errors).toEqual([]);
  await context.close();
});

test("beranda registrasi dan portal trainer saling terhubung", async ({ page }) => {
  await page.goto("/"); await page.getByRole("link", { name: "Masuk trainer" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Empowering Expertise. Creating Impact.");
  for (const name of ["Activate Invitation", "Trainer Login", "Contact RTI Institute"]) await expect(page.getByRole("link", { name })).toBeVisible();
  await page.getByRole("link", { name: "Lihat form registrasi" }).click(); await expect(page.getByRole("heading", { level: 1 })).toHaveText(/Ajarkan pengalaman/);
  const missing = await page.goto("/alamat-yang-tidak-ada"); expect(missing!.status()).toBe(404); await expect(page.getByRole("heading", { name: "Halaman tidak ditemukan" })).toBeVisible();
});
