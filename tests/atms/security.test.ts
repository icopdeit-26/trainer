import { createServer } from "node:net";
import { zipSync, strToU8 } from "fflate";
import { eq, sql } from "drizzle-orm";
import { getTableColumns } from "drizzle-orm";
import { beforeAll, describe, expect, it } from "vitest";
import { asPublic, asSystem } from "@/db/client";
import * as s from "@/db/schema";
import { redact, ungrounded } from "@/lib/ai/gateway";
import { passwordProblem } from "@/lib/account";
import { audit } from "@/lib/audit";
import type { Actor } from "@/lib/auth";
import { recordConsent } from "@/lib/consent";
import { seal, unseal } from "@/lib/crypto";
import { forbiddenContent, type CvRow } from "@/lib/cv";
import { explain } from "@/lib/errors";
import { gates } from "@/lib/gates";
import { clamScan, putFile, readFile, staticThreat, storeUpload } from "@/lib/files";
import { integrationKey, receive, signature, authentic, publishedTrainers } from "@/lib/integration";
import { score, type Candidate, type Request } from "@/lib/matching";
import { ROLES, roleProblem, type RoleCode } from "@/lib/rbac";
import { act, actorOf, competency, EVIDENCE, seed, setting, staff, type TrainerActor } from "./fixtures";
import { resetDatabase } from "./reset";

const all = {} as Record<RoleCode, Actor>; let a: TrainerActor, b: TrainerActor;
const denied = async (p: Promise<unknown>) => { const e = await p.then(() => null, (x: unknown) => x); expect(e, "seharusnya ditolak").not.toBeNull(); return explain(e); };
async function trainer(n: string): Promise<TrainerActor> {
  return asSystem(async (db) => {
    const [t] = await db.insert(s.trainerProfiles).values({ trainerNo: `TRN-UJI-${n}`, fullName: `Trainer ${n}`, status: "active", headline: "Praktisi", city: "Jakarta" }).returning();
    await db.insert(s.trainerContacts).values({ trainerId: t!.id, email: `${n}@uji.example.invalid`, phone: "628111" });
    const [u] = await db.insert(s.users).values({ email: `${n}@uji.example.invalid`, name: `Trainer ${n}`, status: "active", trainerId: t!.id }).returning();
    await db.insert(s.userRoles).values({ userId: u!.id, roleCode: "associate_trainer" });
    return (await actorOf(db, u!.id)) as TrainerActor;
  });
}
beforeAll(async () => {
  await resetDatabase(); await seed();
  for (const r of Object.keys(ROLES) as RoleCode[]) if (ROLES[r].scope === "staff" && r !== "ai_service") all[r] = await staff(r);
  a = await trainer("a"); b = await trainer("b");
  for (const t of [a, b]) await asSystem(async (db) => {
    const id = t.trainerId, doc = await putFile(db, { name: "ktp.pdf", mime: "application/pdf", content: Buffer.from("%PDF-1.4 rahasia"), classification: "confidential", trainerId: id }), pro = await putFile(db, { name: "ijazah.pdf", mime: "application/pdf", content: Buffer.from("%PDF-1.4 ijazah"), classification: "professional", trainerId: id });
    await db.insert(s.trainerDocuments).values([{ trainerId: id, kind: "identity", title: "KTP", classification: "confidential", fileId: doc.id }, { trainerId: id, kind: "degree", title: "Ijazah", classification: "professional", fileId: pro.id }]);
    await db.insert(s.trainerEducation).values({ trainerId: id, level: "s1", institution: "X", program: "Y" });
    const [asg] = await db.insert(s.trainerAssignments).values({ assignmentNo: `ASN-${t.name}`, trainerId: id, title: "Kelas", clientName: "Klien", startsOn: "2099-01-01", endsOn: "2099-01-02" }).returning();
    await db.insert(s.trainerContracts).values({ contractNo: `CTR-${t.name}`, trainerId: id, kind: "agreement", title: "P", status: "sent" });
    await db.insert(s.trainerAdministrative).values({ trainerId: id, basis: "contract_basis", sealed: "x" });
    await db.insert(s.trainerFeeRates).values({ trainerId: id, service: "inhouse", unit: "day", amount: 5_000_000, validFrom: "2026-01-01" });
    await db.insert(s.trainerInvoices).values({ invoiceNo: `TGH-${t.name}`, trainerId: id, assignmentId: asg!.id, gross: 1000 });
    await db.insert(s.trainerEvaluations).values({ trainerId: id, assignmentId: asg!.id, source: "client", scores: { mastery: 4 }, average: 4 });
    await db.insert(s.conflictOfInterest).values({ trainerId: id, organization: "Z", relationship: "R" });
    await db.insert(s.trainerAvailability).values({ trainerId: id, startsOn: "2099-01-01", endsOn: "2099-01-02", status: "available" });
    await db.insert(s.dataSubjectRequests).values({ caseNo: `DSR-${t.name}`, trainerId: id, kind: "access", identityCheck: "uji", dueAt: new Date() });
  });
});

describe("Isolasi baris antartrainer", () => {
  it("trainer hanya melihat baris miliknya pada setiap tabel yang memuat trainer_id", async () => {
    const leaks: string[] = []; let seen = 0;
    for (const [name, table] of Object.entries(s)) {
      if (typeof table !== "object" || !("trainerId" in (getTableColumns(table as never) ?? {}))) continue;
      const rows = (await act(a, (db) => db.select().from(table as never))) as { trainerId: string | null }[];
      seen += rows.length; if (rows.some((r) => r.trainerId !== a.trainerId)) leaks.push(name);
    }
    expect(leaks).toEqual([]); expect(seen).toBeGreaterThan(12);
    expect((await act(a, (db) => db.select().from(s.trainerProfiles))).map((x) => x.id)).toEqual([a.trainerId]);
  });
  it("trainer tidak dapat menulis ke data trainer lain", async () => {
    await denied(act(a, (db) => db.insert(s.trainerEducation).values({ trainerId: b.trainerId, level: "s1", institution: "X", program: "Y" })));
    expect(await act(a, (db) => db.update(s.trainerEducation).set({ institution: "Diubah" }).where(eq(s.trainerEducation.trainerId, b.trainerId)).returning())).toHaveLength(0);
    expect(await denied(act(a, (db) => recordConsent(db, a, b.trainerId, "photo", "granted", EVIDENCE)))).toMatch(/hanya dapat dibuat oleh trainer|tidak berwenang/);
  });
  it("tanpa identitas, tidak ada baris yang terbaca selain pemberitahuan terbit", async () => {
    for (const [name, table] of Object.entries(s)) { if (typeof table !== "object" || !getTableColumns(table as never)) continue; expect(await asPublic((db) => db.select().from(table as never)), name).toHaveLength(0); }
  });
});
describe("Kewenangan staf ditegakkan database", () => {
  const visible = async (table: unknown) => { const out: string[] = []; for (const [r, x] of Object.entries(all)) if ((await act(x, (db) => db.select().from(table as never))).length) out.push(r); return out.sort(); };
  it("rekening dan pajak hanya untuk Finance", async () => {
    expect(await visible(s.trainerAdministrative)).toEqual(["finance_officer"]);
    const secret = await asSystem((db) => db.select({ id: s.files.id }).from(s.files).where(eq(s.files.classification, "confidential")));
    for (const [r, x] of Object.entries(all)) expect(Boolean(await act(x, (db) => readFile(db, secret[0]!.id))), r).toBe(r === "finance_officer");
  });
  it("honorarium tertutup bagi Business Development, Proposal Officer, dan admin", async () => { expect(await visible(s.trainerFeeRates)).toEqual(["finance_officer", "internal_auditor", "management_approver"]); });
  it("kontak pribadi hanya untuk peran yang membutuhkannya", async () => { expect(await visible(s.trainerContacts)).toEqual(["dpo", "finance_officer", "program_manager", "trainer_admin", "trainer_verifier"]); });
  it("auditor membaca tanpa dapat menulis", async () => {
    const x = all.internal_auditor; let writes = 0;
    for (const [, table] of Object.entries(s)) { const cols = typeof table === "object" ? getTableColumns(table as never) as Record<string, unknown> : null; if (!cols || !("createdAt" in cols)) continue; const r = await act(x, (db) => db.update(table as never).set({ createdAt: new Date() } as never).returning()).catch(() => []); writes += (r as unknown[]).length; }
    expect(writes).toBe(0);
  });
  it("matriks peran menolak rangkap jabatan yang berbenturan", () => {
    expect(roleProblem(["management_approver", "finance_officer"])).toMatch(/pemisahan tugas/); expect(roleProblem(["internal_auditor", "trainer_admin"])).toMatch(/pemisahan tugas/); expect(roleProblem(["ai_service"])).not.toBeNull(); expect(roleProblem(["business_development", "program_manager"])).toBeNull();
    expect(ROLES.business_development.permissions).not.toContain("admin_data.read");
  });
  it("jejak audit tidak dapat diubah dan akun aplikasi tidak dapat menyalakan mode penghapusan", async () => {
    await asSystem((db) => audit(db, { userId: null, name: "uji" }, "uji", "uji", null));
    await denied(asSystem((db) => db.execute(sql`update audit_logs set action = 'x'`)));
    await denied(asSystem((db) => db.execute(sql`delete from consent_records`)));
    await denied(asSystem((db) => db.insert(s.auditLogs).values({ seq: 99, at: new Date(), actorLabel: "x", action: "x", entity: "x", detail: {}, prevHash: "x", hash: "x" })));
    const { rows } = await asSystem((db) => db.execute<{ e: boolean }>(sql`select set_config('app.erasure', 'on', true), app_erasing() e`)); expect(rows[0]!.e).toBe(false);
  });
});
describe("Berkas dan enkripsi", () => {
  it("isi berkas terenkripsi, terikat pada barisnya, dan jenisnya ditentukan dari isi", async () => {
    const [f] = await asSystem((db) => db.select().from(s.files)); expect(f!.content.toString("latin1")).not.toContain("%PDF");
    expect(() => unseal(seal(Buffer.from("x"), "file:1"), "file:2")).toThrow();
    const up = (name: string, body: string | Buffer) => act(a, (db) => storeUpload(db, a, new File([typeof body === "string" ? body : new Uint8Array(body)], name), "professional", a.trainerId));
    expect(await denied(up("cv.pdf", "MZ program"))).toMatch(/tidak didukung/); expect(await denied(up("cv.png", "%PDF-1.4"))).toMatch(/tidak didukung/); expect(await denied(up("cv.pdf", "%PDF-1.4 /JavaScript (x)"))).toMatch(/skrip/);
    expect(await denied(up("cv.docx", Buffer.from(zipSync({ "word/vbaProject.bin": strToU8("x") }))))).toMatch(/makro/); expect(await up("cv.pdf", "%PDF-1.4 aman")).toBeTruthy(); expect(staticThreat("application/zip", Buffer.from("504b0304ffff", "hex"))).toMatch(/rusak/);
  });
  it("pemindai ClamAV dipakai bila tersambung dan malware ditolak", async () => {
    const server = createServer((c) => { let n = 0; c.on("data", (d) => { n += d.length; if (d.subarray(-4).equals(Buffer.alloc(4))) c.end(n > 60 ? "stream: Uji.Malware FOUND\0" : "stream: OK\0"); }); }); await new Promise<void>((ok) => server.listen(0, "127.0.0.1", ok));
    const at = `127.0.0.1:${(server.address() as { port: number }).port}`;
    expect(await clamScan(Buffer.from("aman"), at)).toBe("clean"); expect(await clamScan(Buffer.alloc(100, 1), at)).toBe("infected"); expect(await clamScan(Buffer.from("x"), "127.0.0.1:1")).toBe("unavailable"); server.close();
  });
});
describe("Pagar AI", () => {
  it("menyunting data pribadi sebelum dikirim", () => {
    const r = redact("Email rina@contoh.id, HP 0812-3456-7890, NIK 3174012345678901, NPWP 12.345.678.9-012.345, No. Rekening BCA 1234567890\nTanggal lahir 1 Januari 1980\nAlamat rumah: Jl. Melati 1");
    for (const x of ["rina@", "0812", "3174012345678901", "12.345.678", "1234567890", "1980", "Melati"]) expect(r.text).not.toContain(x); expect(r.count).toBeGreaterThanOrEqual(6);
  });
  it("menandai klaim yang tidak ada di sumber", () => { expect(ungrounded({ summary: "Berpengalaman 20 tahun, pemegang CISA dari Universitas Karangan." }, "berpengalaman 15 tahun, pemegang CISA")).toEqual(expect.arrayContaining(["20", "Universitas Karangan"])); expect(ungrounded({ summary: "Pemegang CISA selama 15 tahun." }, "berpengalaman 15 tahun, pemegang CISA")).toEqual([]); });
  it("menolak data terlarang di teks CV", () => { const c = { summary: "NPWP 12.345.678.9-012.345" } as never; expect(forbiddenContent(c)).toMatch(/NPWP/); expect(forbiddenContent({ summary: "Mengajar sejak 2010 di 12 bank." } as never)).toBeNull(); void ({} as CvRow); });
});
describe("Skor matching", () => {
  const W = { competency: 30, industry: 20, training: 15, certification: 10, availability: 10, performance: 10, budget: 5 }, need: Request = { clientName: "PT Bank Uji Tbk", industry: "Perbankan", theme: "Credit Risk", startsOn: "2099-01-01", endsOn: "2099-01-02", method: "offline", location: null, language: "Indonesia", needs: [{ competencyId: "k", name: "Credit Risk", minLevel: 4, mandatory: true }], certifications: [{ name: "CRMP", mandatory: true }], feeBudget: 100, day: "2026-12-26" };
  const best: Candidate = { id: "1", industries: ["Perbankan"], modes: [], services: [], languages: [], travelReady: true, city: null, skills: [{ id: "s", competencyId: "k", self: 5, verified: 5 }], experiences: Array.from({ length: 5 }, (_, i) => ({ id: `${i}`, title: "Credit Risk", year: 2026, industry: "Perbankan", competencyId: "k", theme: null, verified: true })), jobs: [{ id: "j", position: "Kepala", industry: "Perbankan", verified: true }], certs: [{ id: "c", name: "CRMP Level 5", validUntil: null, verified: true }], busy: [{ status: "available", assignment: false }], conflicts: [], performance: { average: 5, samples: 30 }, feePerDay: 90 };
  it("memberi nilai penuh bila semua terpenuhi dan mengikuti bobot", () => { const m = score(need, best, W); expect(m).toMatchObject({ eligible: true, score: 100, confidence: "high", gaps: [] }); expect(score(need, { ...best, performance: { average: 1, samples: 9 } }, W).score).toBe(90); });
  it("gerbang wajib menggugurkan tanpa melihat skor", () => { const off = (x: Partial<Candidate>) => score(need, { ...best, ...x }, W).eligible; expect(off({ certs: [{ id: "c", name: "CRMP", validUntil: "2098-12-31", verified: true }] })).toBe(false); expect(off({ conflicts: ["Bank Uji"] })).toBe(false); expect(off({ busy: [{ status: "confirmed", assignment: true }] })).toBe(false); expect(off({ skills: [{ id: "s", competencyId: "k", self: 4, verified: null }] })).toBe(false); });
  it("tidak menyebut nilai honorarium pada bukti", () => { expect(JSON.stringify(score(need, best, W))).not.toMatch(/\b90\b.*rupiah|Rp/); expect(score(need, { ...best, feePerDay: 500 }, W).evidence.find((e) => e.criterion === "budget")!.description).toBe("Tarif di atas anggaran"); });
});
describe("Integrasi", () => {
  const body = JSON.stringify({ externalRef: "WEB-1", clientName: "PT Uji", industry: "Perbankan", theme: "Manajemen Risiko" });
  it("tertutup secara default, bertanda tangan, dan idempoten", async () => {
    expect(await asSystem((db) => receive(db, "rtiinstitute", "opportunities", "kunci-0001", body))).toMatchObject({ status: 403 });
    await asSystem((db) => db.update(s.integrationConfigs).set({ enabled: true }));
    expect(await asSystem((db) => receive(db, "trainlive", "opportunities", "kunci-0001", body))).toMatchObject({ status: 404 });
    const first = await asSystem((db) => receive(db, "rtiinstitute", "opportunities", "kunci-0001", body)); expect(first.status).toBe(201);
    expect(await asSystem((db) => receive(db, "rtiinstitute", "opportunities", "kunci-0001", body))).toMatchObject({ status: 201, body: { replayed: true, requirementNo: first.body.requirementNo } });
    expect(await asSystem((db) => receive(db, "rtiinstitute", "opportunities", "kunci-0001", body.replace("WEB-1", "WEB-2")))).toMatchObject({ status: 409 });
    const ts = String(Math.floor(Date.now() / 1000)), h = (sig: string, at = ts) => new Headers({ "x-rti-timestamp": at, "x-rti-signature": sig });
    expect(authentic("cert", h(signature(integrationKey("cert"), ts, body)), body)).toBe(true); expect(authentic("cert", h(signature(integrationKey("trainlive"), ts, body)), body)).toBe(false); expect(authentic("cert", h(signature(integrationKey("cert"), "1000000000", body), "1000000000"), body)).toBe(false);
  });
  it("profil publik hanya untuk trainer yang menyetujui publikasi", async () => {
    expect(await asSystem(publishedTrainers)).toEqual([]);
    await act(a, (db) => recordConsent(db, a, a.trainerId, "website_publication", "granted", EVIDENCE));
    const list = await asSystem(publishedTrainers); expect(list).toHaveLength(1); expect(Object.keys(list[0]!).sort()).toEqual(["expertise", "headline", "name", "titles"]);
    await act(a, (db) => recordConsent(db, a, a.trainerId, "website_publication", "declined", EVIDENCE)); expect(await asSystem(publishedTrainers)).toEqual([]);
  });
});
it("kata sandi lemah ditolak", () => { expect(passwordProblem("pendek", "a@b.id")).not.toBeNull(); expect(passwordProblem("rtiinstitute2027!", "a@b.id")).not.toBeNull(); expect(passwordProblem("merpati-biru-terbang", "a@b.id")).toBeNull(); });
void competency; void setting;
it("gerbang tata kelola terbaca sama oleh peran yang tidak dapat membuka registernya", async () => {
  await act(all.management_approver, (db) => db.update(s.privacyRegisters).set({ status: "approved", approvedBy: all.management_approver.userId }).where(eq(s.privacyRegisters.code, "TRANSFER-HOSTING")));
  const state = async (r: RoleCode) => (await act(all[r], gates)).find((g) => g.code === "hosting")!.ok;
  expect(await state("trainer_admin")).toBe(true); expect(await state("dpo")).toBe(true); expect(await act(all.trainer_admin, (db) => db.select().from(s.privacyRegisters))).toHaveLength(0);
});
it("aksi tidak memanggil redirect di dalam transaksi", async () => {
  const { readFileSync } = await import("node:fs");
  for (const f of ["src/app/(atms)/app/actions.ts", "src/app/(atms)/portal/actions.ts"]) expect(readFileSync(f, "utf8"), f).not.toMatch(/\bredirect\(/);
});
it("isian multibaris dari peramban disamakan dan karakter kendali dibuang", async () => {
  const { tidy } = await import("@/lib/tidy");
  expect(tidy("Satu\r\n- dua\rtiga\u0000\u0007 ")).toBe("Satu\n- dua\ntiga"); expect(tidy(null)).toBe("");
});
