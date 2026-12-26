import { expect, test } from "@playwright/test";
import { as, confirm, gone, PASSWORD } from "./helpers";
import { lastMail } from "./mail";

const EMAIL = `calon-${Date.now()}@uji.example.invalid`, NAME = "Wulan Safitri";
const day = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString().slice(0, 10);
test.describe.configure({ mode: "serial" });

test("undangan sampai profil terverifikasi", async ({ browser }) => {
  const admin = await as(browser, "admin");
  await admin.page.goto("/app/undangan");
  const f = admin.page.locator("form").filter({ has: admin.page.getByRole("button", { name: "Simpan dan kirim" }) });
  await f.getByLabel("Nama", { exact: false }).first().fill(NAME); await f.getByLabel("Email", { exact: true }).fill(EMAIL); await f.getByLabel("Keahlian awal").selectOption({ label: "Enterprise Risk Management" });
  await f.getByRole("button", { name: "Simpan dan kirim" }).click(); await expect(f.getByRole("status")).toContainText("dibuat dan dikirim");
  const link = (await lastMail(EMAIL, "invitation")).match(/https?:\/\/\S+/)![0];
  const guest = await browser.newContext({ baseURL: "http://localhost:3000", locale: "id-ID" }), page = await guest.newPage();
  await page.goto(link); await page.getByRole("button", { name: "Kirim kode" }).click(); await expect(page.getByRole("heading", { name: "2. Buat akun" })).toBeVisible();
  const code = (await lastMail(EMAIL, "invitation.code")).match(/\b\d{6}\b/)![0];
  await page.getByLabel(/Kode 6 digit/).fill(code); await page.getByLabel("Kata sandi", { exact: true }).fill(PASSWORD); await page.getByLabel("Ulangi kata sandi").fill(PASSWORD); await page.getByRole("checkbox").check(); await page.getByRole("button", { name: "Aktifkan akun" }).click();
  await page.waitForURL(/masuk/); await expect(page.getByRole("status")).toContainText("Akun Anda aktif");
  await page.goto(link); await expect(page.getByRole("heading", { name: "Undangan tidak berlaku" })).toBeVisible();
  await page.goto("/masuk"); await page.getByLabel("Email").fill(EMAIL); await page.getByLabel("Kata sandi", { exact: true }).fill(PASSWORD); await page.getByRole("button", { name: "Masuk", exact: true }).click(); await page.waitForURL(/portal/);
  await page.goto("/portal/profil/pribadi"); await page.getByLabel("Kota domisili").fill("Semarang"); await page.getByLabel("Gelar akademik").fill("S.E., M.M."); await page.getByLabel("Bahasa yang dikuasai").fill("Indonesia, Inggris"); await page.getByLabel(/^Headline profesional/).fill("Praktisi risiko operasional perbankan");
  await page.getByLabel(/^Ringkasan profil/).fill("Wulan memiliki pengalaman dua belas tahun di bidang risiko operasional bank umum. Ia memfasilitasi pelatihan RCSA, manajemen insiden, dan budaya risiko dengan studi kasus yang disesuaikan untuk unit kerja peserta di kantor pusat dan cabang.");
  // Simpan otomatis bekerja tanpa menekan tombol.
  await expect(page.getByText(/Tersimpan otomatis pukul/)).toBeVisible({ timeout: 10_000 }); await page.reload(); await expect(page.getByLabel("Kota domisili")).toHaveValue("Semarang");
  await page.goto("/portal/profil/pendidikan/baru"); await page.getByLabel("Institusi").fill("Universitas Contoh"); await page.getByLabel("Program studi").fill("Manajemen"); await page.getByRole("button", { name: "Simpan" }).click(); await page.waitForURL(/pendidikan$/);
  await page.goto("/portal/profil/karier/baru"); await page.getByLabel("Jabatan").fill("Kepala Bagian Risiko Operasional"); await page.getByLabel("Perusahaan atau institusi").fill("PT Bank Sangat Rahasia"); await page.getByLabel("Mulai").fill("2014-01-01"); await page.getByLabel("Industri").fill("Perbankan"); await page.getByLabel(/terikat NDA/).check(); await page.getByRole("button", { name: "Simpan" }).click(); await expect(page.getByRole("alert").first()).toContainText("nama samaran");
  await page.getByLabel(/Nama samaran/).fill("Bank umum nasional"); await page.getByRole("button", { name: "Simpan" }).click(); await page.waitForURL(/karier$/);
  await page.goto("/portal/profil/preferensi"); await page.getByLabel("Tatap muka").check(); await page.getByLabel("In-house training").check(); await page.getByRole("button", { name: "Simpan", exact: true }).click(); await expect(page.getByText(/Tersimpan\. Profil/)).toBeVisible();
  await page.goto("/portal/profil/persetujuan"); await page.getByRole("form", { name: /Tolak Komunikasi pemasaran/ }).getByRole("button").click(); await expect(page.getByText(/Anda tidak menyetujui/)).toBeVisible();
  await page.goto("/portal/profil/kirim"); await page.getByRole("button", { name: "Kirim untuk diperiksa" }).click(); await expect(page.getByText(/berstatus diajukan/)).toBeVisible();
  const v = await as(browser, "verifier"); await v.page.goto("/app/trainer?status=submitted"); await v.page.getByRole("link", { name: NAME }).click(); await v.page.waitForURL(/trainer\/[0-9a-f-]{36}/);
  await v.page.getByRole("button", { name: "Verifikasi", exact: true }).first().click(); await expect(v.page.getByText("Terverifikasi", { exact: true }).first()).toBeVisible();
  await v.page.getByRole("button", { name: "Setujui profil" }).click(); await gone(v.page, "Setujui profil");
  await admin.page.goto(`/app/undangan?q=${encodeURIComponent(EMAIL)}`); await expect(admin.page.locator("table, main ul, main article").getByText("Disetujui", { exact: true }).first()).toBeVisible();
  expect([...admin.problems, ...v.problems]).toEqual([]);
});

test("matching, proposal, persetujuan CV, dan pemblokiran setelah ditarik", async ({ browser }) => {
  const bd = await as(browser, "bd"); await bd.page.goto("/app/data/requirements"); await bd.page.getByRole("link", { name: /REQ-/ }).first().click(); await bd.page.waitForURL(/kebutuhan/);
  await bd.page.getByRole("button", { name: /Jalankan/ }).click(); await expect(bd.page.getByText("Rekomendasi utama")).toBeVisible(); await expect(bd.page.getByRole("heading", { name: /1\. Ratna Puspitasari/ })).toBeVisible();
  await bd.page.getByLabel(/Ratna Puspitasari, skor/).check(); await bd.page.getByRole("button", { name: "Buat proposal" }).click(); await bd.page.waitForURL(/app\/proposal\/[0-9a-f-]{36}/); const url = bd.page.url();
  await expect(bd.page.getByText("Proposal terblokir.")).toBeVisible(); await expect(bd.page.getByRole("button", { name: "Ajukan ke Management" })).toBeDisabled();
  await bd.page.getByRole("button", { name: "Minta konfirmasi jadwal" }).click(); await expect(bd.page.getByText("Menunggu konfirmasi jadwal").first()).toBeVisible();
  const tr = await as(browser, "ratna"); await tr.page.goto("/portal/proposal"); await tr.page.getByRole("button", { name: "Saya tersedia" }).click(); await expect(tr.page.getByText("Tidak ada permintaan baru.")).toBeVisible();
  const of = await as(browser, "officer"); await of.page.goto(url); await of.page.getByRole("button", { name: "Susun CV proposal" }).click(); await of.page.waitForURL(/app\/cv\//); await of.page.getByRole("button", { name: "Kirim ke trainer" }).click(); await expect(of.page.getByText("Menunggu trainer").first()).toBeVisible();
  await of.page.goto(url); await of.page.getByRole("button", { name: "Minta persetujuan CV" }).click(); await expect(of.page.getByText(/belum menyetujui penggunaan CV/)).toBeVisible();
  await of.page.getByLabel("Latar belakang").fill("Bank membutuhkan pimpinan cabang yang mampu membaca profil risiko."); await of.page.getByLabel("Pendekatan").fill("Lokakarya dua hari.\n- Studi kasus cabang\n- Simulasi keputusan"); await of.page.getByLabel("Investasi").fill("Sesuai penawaran terlampir."); await of.page.getByRole("button", { name: "Simpan", exact: true }).click(); await expect(of.page.getByText("Proposal tersimpan.")).toBeVisible();
  await tr.page.goto("/portal/persetujuan"); await tr.page.getByRole("link", { name: "Periksa" }).click(); await expect(tr.page.getByText("PT Bank Uji Nusantara").first()).toBeVisible(); await tr.page.getByRole("button", { name: "Decline" }).click(); await expect(tr.page.getByRole("alert").first()).toContainText("Tuliskan alasan"); await tr.page.getByRole("button", { name: "Approve" }).click(); await gone(tr.page, "Approve");
  await of.page.reload(); await expect(of.page.getByText(/Semua trainer mengonfirmasi/)).toBeVisible(); await of.page.getByRole("button", { name: "Ajukan ke Management" }).click(); await expect(of.page.getByText("Menunggu persetujuan manajemen").first()).toBeVisible();
  const ap = await as(browser, "approver"); await ap.page.goto(url); await ap.page.getByRole("button", { name: "Setujui proposal" }).click(); await gone(ap.page, "Setujui proposal");
  await of.page.reload(); await of.page.getByRole("button", { name: "Buat dokumen final" }).click(); const pdf = of.page.getByRole("link", { name: "PDF final" }); await expect(pdf).toBeVisible();
  const href = (await pdf.getAttribute("href"))!, ok = await of.page.request.get(href); expect(ok.status()).toBe(200); expect((await ok.body()).subarray(0, 5).toString()).toBe("%PDF-");
  // Tautan bertanda tangan tidak dapat dipakai akun lain.
  expect((await tr.page.request.get(href)).status()).toBe(403);
  await tr.page.goto("/portal/persetujuan"); await tr.page.getByRole("row").filter({ hasText: "PT Bank Uji Nusantara" }).getByRole("button", { name: "Tarik" }).click(); await confirm(tr.page, "Tarik persetujuan"); await expect(tr.page.getByText("Ditarik").first()).toBeVisible();
  expect((await of.page.request.get(href)).status()).toBe(404);
  await of.page.reload(); await expect(of.page.getByText(/menarik persetujuan penggunaan CV/)).toBeVisible(); await expect(of.page.getByRole("link", { name: "PDF final" })).toHaveCount(0);
  await of.page.getByRole("button", { name: "Catat pengiriman" }).click(); const d = of.page.locator("dialog[open]"); await d.getByRole("textbox").fill("Email resmi"); await d.getByRole("button", { name: "Sudah saya kirim" }).click(); await expect(d.getByRole("alert")).toContainText("menarik persetujuan"); await d.getByRole("button", { name: "Kembali" }).click();
  const dpo = await as(browser, "dpo"); await dpo.page.goto("/app/privasi"); await dpo.page.getByRole("button", { name: "Tinjau" }).first().click(); await confirm(dpo.page, "Simpan", "Belum pernah dikirim ke klien."); await expect(dpo.page.getByText("Sudah ditinjau").first()).toBeVisible();
  for (const x of [bd, tr, of, ap, dpo]) expect(x.problems).toEqual([]);
});

test("penugasan, evaluasi, tagihan, dan pembayaran", async ({ browser }) => {
  const pm = await as(browser, "pm"); await pm.page.goto("/app/penugasan"); const f = pm.page.locator("form").filter({ has: pm.page.getByRole("button", { name: "Kirim permintaan" }) });
  const pick = f.getByRole("combobox", { name: "Trainer", exact: true }); await pick.selectOption((await pick.locator("option").filter({ hasText: "Sinta Maharani" }).getAttribute("value"))!); await f.getByLabel("Judul pelatihan").fill("Leadership for new managers"); await f.getByLabel("Klien").fill("PT BUMN Contoh"); await f.getByLabel("Mulai").fill(day(0)); await f.getByRole("button", { name: "Kirim permintaan" }).click(); await pm.page.waitForURL(/penugasan\/[0-9a-f-]{36}/); const url = pm.page.url();
  const tr = await as(browser, "sinta"); await tr.page.goto("/portal/penugasan"); await tr.page.getByRole("button", { name: "Terima penugasan" }).click(); await expect(tr.page.getByText("Diterima").first()).toBeVisible();
  await pm.page.reload(); await pm.page.getByRole("button", { name: "Konfirmasi penugasan" }).click(); await expect(pm.page.getByText("Batas penyerahan materi")).toBeVisible(); await pm.page.getByRole("button", { name: "Tandai selesai" }).click(); await expect(pm.page.getByText("Selesai", { exact: true }).first()).toBeVisible();
  const e = pm.page.getByRole("form", { name: "Catat evaluasi" }); await e.getByLabel("Jumlah responden").fill("20"); for (const l of ["Penguasaan materi", "Kemampuan fasilitasi", "Kejelasan komunikasi"]) await e.getByLabel(l).fill("4.5"); await e.getByRole("button", { name: "Simpan evaluasi" }).click(); await expect(e.getByRole("status")).toContainText("menunggu verifikasi");
  const ap = await as(browser, "approver"); await ap.page.goto("/app/evaluasi"); await ap.page.getByRole("button", { name: "Verifikasi", exact: true }).first().click(); await expect(ap.page.getByText("Tidak ada evaluasi yang menunggu.")).toBeVisible();
  await tr.page.goto("/portal/honorarium"); const p = tr.page.getByRole("form", { name: "Data pembayaran" }); await p.getByLabel(/Nama legal/).fill("Sinta Maharani"); await p.getByLabel(/Nama bank/).fill("Bank Contoh"); await p.getByLabel(/Nomor rekening/).fill("1234567890"); await p.getByLabel(/Nama pemilik/).fill("Sinta Maharani"); await p.getByRole("button", { name: "Simpan terenkripsi" }).click(); await expect(tr.page.getByText("•••• 7890")).toBeVisible();
  const i = tr.page.getByRole("form", { name: "Ajukan tagihan" }); await i.getByLabel(/^Honorarium/).fill("8.000.000"); await i.getByRole("button", { name: "Ajukan tagihan" }).click(); await expect(tr.page.getByText("Diajukan").first()).toBeVisible();
  const fin = await as(browser, "finance"); await fin.page.goto("/app/keuangan"); await fin.page.getByLabel("Pajak dipotong (Rp)").fill("200.000"); await fin.page.getByLabel("Dasar perhitungan").fill("Dasar pajak contoh"); await fin.page.getByRole("button", { name: "Verifikasi", exact: true }).click(); await expect(fin.page.getByText("Terverifikasi").first()).toBeVisible(); await gone(fin.page, /Setujui/);
  await ap.page.goto("/app/keuangan"); await ap.page.getByRole("button", { name: /Setujui Rp/ }).click(); await expect(ap.page.getByText("Disetujui").first()).toBeVisible(); await expect(ap.page.getByRole("heading", { name: "Data pembayaran trainer" })).toHaveCount(0);
  await fin.page.reload(); await fin.page.getByLabel("Nomor referensi").fill("TRF-0001"); await fin.page.getByRole("button", { name: "Catat pembayaran" }).click(); await expect(fin.page.getByText("Tidak ada tagihan yang menunggu.")).toBeVisible();
  await tr.page.reload(); await expect(tr.page.getByText("TRF-0001")).toBeVisible();
  const bd = await as(browser, "bd"); for (const path of ["/app/keuangan", "/app/data/fees", "/app/pengguna", "/app/audit"]) { await bd.page.goto(path); await expect(bd.page.getByRole("heading", { name: "Halaman tidak ditemukan" })).toBeVisible(); }
  await tr.page.goto("/app/trainer"); await tr.page.waitForURL(/portal/);
  for (const x of [pm, tr, ap, fin]) expect(x.problems).toEqual([]);
});

test("hak data pribadi: salinan, permintaan, dan audit", async ({ browser }) => {
  const tr = await as(browser, "arief"); await tr.page.goto("/portal/privasi"); await tr.page.getByLabel("Kata sandi").fill(PASSWORD); const dl = tr.page.waitForEvent("download"); await tr.page.getByRole("button", { name: "Unduh salinan data" }).click(); expect((await dl).suggestedFilename()).toBe("salinan-data-rti.json");
  await tr.page.getByLabel("Jenis permintaan").selectOption("restriction"); await tr.page.getByRole("button", { name: "Kirim permintaan" }).click(); await expect(tr.page.getByText(/DSR-\d{4}-\d{4}/).first()).toBeVisible();
  const dpo = await as(browser, "dpo"); await dpo.page.goto("/app/privasi"); await dpo.page.getByLabel(/Penyelesaian/).first().fill("Pemrosesan pemasaran dihentikan sesuai permintaan."); await dpo.page.getByRole("button", { name: "Selesaikan" }).first().click(); await expect(dpo.page.getByText("Tidak ada permintaan terbuka.")).toBeVisible();
  await dpo.page.goto("/app/audit"); await expect(dpo.page.getByText(/Rantai audit utuh/)).toBeVisible();
  expect([...tr.problems, ...dpo.problems]).toEqual([]);
});
