import assert from "node:assert/strict";
import { test } from "node:test";
import { ACADEMIES } from "../src/lib/academies.ts";
import { restoreDraft } from "../src/lib/draft-storage.ts";
import { buildRegistration, checkStep, emptyDraft, emptyPosition, firstIncompleteStep, LAST_STEP, normalizeLinkedin, type Draft } from "../src/lib/registration.ts";
import { RegistrationSchema } from "../src/lib/registration-schema.ts";

const now = new Date("2026-12-26T05:00:00Z");
const consents = { statementConsent: true, dataConsent: true, publicationConsent: false };
const complete = (change: Partial<Draft> = {}): Draft => ({
  ...emptyDraft(), salutation: "Ibu", name: "Contoh Pendaftar, S.E.", email: "Contoh@Example.Invalid", whatsapp: "0812 0000 0000", city: "Bandung",
  job: "employed", needsPermission: "ya", academies: ["IAC", "GRC"], topics: ["Credit Audit", "Key Risk Indicator", "Lean Banking"], levels: ["Advanced", "Basic"],
  modes: ["ONLINE", "INHOUSE"], years: "18",
  positions: [{ role: "Kepala Divisi Audit Intern", institution: "", from: "2019", to: "", current: true }],
  teachings: [{ topic: "Audit intern berbasis risiko", organizer: "Internal bank", year: "2025" }],
  certificates: [{ name: "QIA", issuer: "Penerbit contoh", month: "3", year: "2027", lifetime: false }],
  ...change,
});

test("isian lengkap lolos di semua langkah dan diterima pemeriksaan server", () => {
  const draft = complete();
  assert.equal(firstIncompleteStep(draft, now), LAST_STEP);
  const payload = RegistrationSchema.parse(buildRegistration(draft, consents));
  assert.equal(payload.email, "contoh@example.invalid");
  assert.equal(payload.headline, "Kepala Divisi Audit Intern, 18 tahun di perbankan");
  assert.deepEqual(payload.academyCodes, ["GRC", "IAC"]);
  assert.deepEqual(payload.deliveryModes, ["INHOUSE", "ONLINE"]);
  assert.deepEqual(payload.experience, ["Kepala Divisi Audit Intern, 2019 sampai sekarang", "Mengajar Audit intern berbasis risiko, Internal bank, 2025"]);
  assert.deepEqual(payload.credentials, ["QIA, Penerbit contoh, berlaku sampai Maret 2027"]);
  assert.match(payload.note, /Topik Internal Audit: Credit Audit\nTopik GRC: Key Risk Indicator\nPeserta: Basic, Advanced/);
  assert.doesNotMatch(payload.note, /Lean Banking/, "topik bidang yang tidak dipilih tidak ikut terkirim");
});

test("form kosong menunjukkan kesalahan di langkah pertama", () => {
  assert.equal(firstIncompleteStep(emptyDraft(), now), 1);
  assert.deepEqual(Object.keys(checkStep(emptyDraft(), 1, now)).sort(), ["city", "email", "job", "name", "salutation", "whatsapp"]);
  assert.match(checkStep(complete({ whatsapp: "0812 000" }), 1, now).whatsapp, /kurang lengkap/);
});

test("minimal dua dan maksimal empat pengalaman", () => {
  assert.match(checkStep(complete({ neverTaught: true }), 3, now).experience, /minimal dua/);
  const position = { ...emptyPosition(), role: "Auditor", from: "2010", to: "2018" };
  assert.deepEqual(checkStep(complete({ neverTaught: true, positions: [position, position] }), 3, now), {});
  assert.match(checkStep(complete({ positions: [position, position, position, position] }), 3, now).experience, /Paling banyak empat/);
  assert.match(checkStep(complete({ positions: [{ ...position, to: "2009" }] }), 3, now)["position-0-to"], /sebelum tahun mulai/);
  assert.match(checkStep(complete({ positions: [{ ...position, to: "2027" }] }), 3, now)["position-0-to"], /antara 1960 dan 2026/);
});

test("sertifikat boleh kosong, tetapi yang kedaluwarsa ditolak", () => {
  assert.deepEqual(checkStep(complete({ certificates: [] }), 4, now), {});
  const certificate = { name: "CIA", issuer: "", month: "11", year: "2026", lifetime: false };
  assert.match(checkStep(complete({ certificates: [certificate] }), 4, now)["certificate-0-expiry"], /sudah lewat/);
  assert.deepEqual(checkStep(complete({ certificates: [{ ...certificate, month: "12" }] }), 4, now), {});
  assert.deepEqual(checkStep(complete({ certificates: [{ ...certificate, month: "", year: "", lifetime: true }] }), 4, now), {});
});

test("isian terpanjang yang diizinkan form tetap muat di batas situs utama", () => {
  const byLength = [...ACADEMIES].sort((a, b) => b.topics.join().length - a.topics.join().length).slice(0, 3);
  const long = (length: number) => "x".repeat(length);
  const draft = complete({
    name: long(120), city: long(80), academies: byLength.map(({ code }) => code), topics: byLength.flatMap(({ topics }) => topics), otherTopics: long(150),
    levels: ["Basic", "Intermediate", "Advanced", "Executive"], modes: ["INHOUSE", "ONLINE", "HYBRID"], years: "60",
    positions: Array.from({ length: 2 }, () => ({ role: long(100), institution: long(80), from: "2010", to: "2018", current: false })),
    teachings: Array.from({ length: 2 }, () => ({ topic: long(100), organizer: long(80), year: "2020" })),
    certificates: Array.from({ length: 8 }, () => ({ name: long(80), issuer: long(45), month: "9", year: "2027", lifetime: false })),
  });
  assert.equal(firstIncompleteStep(draft, now), LAST_STEP);
  const result = RegistrationSchema.safeParse(buildRegistration(draft, consents));
  assert.ok(result.success, JSON.stringify(result.error?.issues));
});

test("server menolak data tanpa persetujuan wajib, bidang asing, dan kolom tambahan", () => {
  const payload = buildRegistration(complete(), consents);
  assert.equal(RegistrationSchema.safeParse({ ...payload, dataConsent: false }).success, false);
  assert.equal(RegistrationSchema.safeParse({ ...payload, academyCodes: ["ZZZ"] }).success, false);
  assert.equal(RegistrationSchema.safeParse({ ...payload, status: "APPROVED" }).success, false);
});

test("alamat LinkedIn dirapikan", () => {
  assert.equal(normalizeLinkedin("linkedin.com/in/contoh?utm=1"), "https://linkedin.com/in/contoh");
  assert.deepEqual(checkStep(complete({ linkedinUrl: "www.linkedin.com/in/contoh/" }), 1, now), {});
  assert.ok(checkStep(complete({ linkedinUrl: "contoh.com/saya" }), 1, now).linkedinUrl);
});

test("simpanan yang rusak tidak menggagalkan form", () => {
  assert.deepEqual(restoreDraft(null), emptyDraft());
  const restored = restoreDraft({ name: 5, city: "Medan", positions: [null, { role: "Auditor", current: "ya" }], topics: ["A", 3], teachings: [] });
  assert.equal(restored.name, "");
  assert.equal(restored.city, "Medan");
  assert.deepEqual(restored.positions, [{ ...emptyPosition(), role: "Auditor" }]);
  assert.deepEqual(restored.topics, ["A"]);
  assert.equal(restored.teachings.length, 1);
});
