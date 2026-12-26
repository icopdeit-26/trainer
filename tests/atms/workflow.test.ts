import { createServer, type Server } from "node:http";
import { eq, sql } from "drizzle-orm";
import { Client } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { asSystem } from "@/db/client";
import * as s from "@/db/schema";
import { today } from "@/lib/labels";
import { answerAssignment, completeAssignment, confirmAssignment, decideEvaluation, performance, recordEvaluation, requestAssignment, reschedule, respondEvaluation, setAvailability } from "@/lib/assignments";
import { reviewAi, runAi } from "@/lib/ai/gateway";
import { applyToCv, cvInput } from "@/lib/ai/inputs";
import { consentStates, recordConsent, withdrawConsent } from "@/lib/consent";
import { contentOf, createCv, decideCv, editCv, loadCv, sendCv } from "@/lib/cv";
import { explain } from "@/lib/errors";
import { answerContract, decideInvoice, openAdministrative, recordPayment, saveAdministrative, submitInvoice, verifyInvoice } from "@/lib/finance";
import { activateInvitation, createInvitation, importInvitations, requestCode, revokeInvitation, sendInvitation, viewInvitation } from "@/lib/invitations";
import { latestRun, runMatching } from "@/lib/matching";
import { PERSONAL, PREFERENCES, reviewProfile, saveProfile, submitProfile, verifyItem, verifySkill } from "@/lib/onboarding";
import { advanceIncident, decideDeletion, executeDeletion, exportData, openIncident, openRequest, placeHold, proposeDeletion, releaseHold, resolveRequest } from "@/lib/privacy";
import { addCandidate, answerAvailability, answerCvConsent, createProposal, decideProposal, draftDocument, finalizeProposal, loadProposal, markSent, moveProposal, problems, replaceCandidate, requestAvailability, requestCvConsent, saveProposal, submitProposal } from "@/lib/proposals";
import { saveRecord } from "@/lib/records";
import { act, actorOf, competency, EVIDENCE, form, ready, seed, setting, staff, type TrainerActor } from "./fixtures";
import { resetDatabase } from "./reset";
import type { Actor } from "@/lib/auth";

type Team = Record<"admin" | "verifier" | "bd" | "officer" | "pm" | "finance" | "approver" | "dpo" | "super", Actor>;
let t = {} as Team, one: TrainerActor, two: TrainerActor, erm: string, cyber: string, requirementId: string, proposalId: string, candidateId: string, assignmentId: string;
const fails = async (p: Promise<unknown>, text: RegExp) => { const e = await p.then(() => null, (x: unknown) => x); expect(e, "seharusnya ditolak").not.toBeNull(); expect(explain(e)).toMatch(text); };

let claude: Server; const seen: { system: string; user: string; body: Record<string, unknown> }[] = []; let answer: (ref: string[]) => unknown = () => ({});
beforeAll(async () => {
  await resetDatabase(); await seed();
  const roles = { admin: "trainer_admin", verifier: "trainer_verifier", bd: "business_development", officer: "proposal_officer", pm: "program_manager", finance: "finance_officer", approver: "management_approver", dpo: "dpo", super: "super_admin" } as const;
  for (const [k, r] of Object.entries(roles)) t[k as keyof Team] = await staff(r, k);
  erm = await competency("ERM"); cyber = await competency("CYBER");
  claude = createServer((req, res) => { let raw = ""; req.on("data", (d) => (raw += d)); req.on("end", () => { const b = JSON.parse(raw) as { system: string; messages: { content: string }[] }; seen.push({ system: b.system, user: b.messages[0]!.content, body: b }); res.setHeader("content-type", "application/json"); res.end(JSON.stringify({ content: [{ type: "text", text: JSON.stringify(answer([...b.messages[0]!.content.matchAll(/"ref":"([^"]+)"/g)].map((m) => m[1]!))) }], stop_reason: "end_turn", usage: { input_tokens: 900, output_tokens: 300 } })); }); });
  await new Promise<void>((ok) => claude.listen(0, "127.0.0.1", ok));
  process.env.ANTHROPIC_BASE_URL = `http://127.0.0.1:${(claude.address() as { port: number }).port}`; process.env.ANTHROPIC_API_KEY = "kunci-uji-lokal";
});
afterAll(() => { claude.close(); });

async function invite(name: string, email: string) {
  const i = await act(t.admin, (db) => createInvitation(db, t.admin, { name, email, phone: "628123456789", competencyId: erm, language: "id", channel: "both", note: null }));
  const token = await sendInvitation(t.admin, i.id), { code } = await requestCode(token, "");
  const u = await activateInvitation(token, code, "merpati-biru-terbang-77", true, "a".repeat(64));
  return { token, id: i.id, actor: (await asSystem((db) => actorOf(db, u.id))) as TrainerActor };
}
async function fillProfile(a: TrainerActor, name: string) {
  const file = new File([Buffer.from("89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d49444154789c6360f8cf500f0003860180a5b1c6a90000000049454e44ae426082", "hex")], "foto.png");
  await act(a, (db) => saveProfile(db, a, PERSONAL, form({ fullName: name, titles: "S.E., M.M., CRISC", phone: "0812-3456-7890", city: "Jakarta", country: "Indonesia", languages: "Indonesia, Inggris", currentPosition: "Risk Advisor", currentOrganization: "Konsultan independen", headline: "Praktisi manajemen risiko perbankan", summary: `${name} memiliki pengalaman lima belas tahun di bidang manajemen risiko perbankan, mencakup risiko kredit, risiko operasional, dan tata kelola. Aktif memfasilitasi pelatihan untuk bank umum dan lembaga jasa keuangan dengan pendekatan studi kasus.`, photoFileId: file }), false));
  await act(a, (db) => saveRecord(db, a, "education", null, form({ level: "s2", institution: "Universitas Contoh", program: "Manajemen Risiko", graduationYear: "2010", degree: "M.M." }), { trainerId: a.trainerId }));
  await act(a, (db) => saveRecord(db, a, "employment", null, form({ company: "PT Bank Rahasia Tbk", position: "Kepala Divisi Risiko", startsOn: "2012-01-01", industry: "Perbankan", responsibilities: "Memimpin penerapan kerangka manajemen risiko.", underNda: "on", publicName: "Bank umum swasta nasional" }), { trainerId: a.trainerId }));
  for (const y of ["2024", "2025", "2026"]) await act(a, (db) => saveRecord(db, a, "experiences", null, form({ kind: "training", title: `Enterprise Risk Management angkatan ${y}`, year: y, clientName: "Bank Contoh", industry: "Perbankan", competencyId: erm, role: "trainer", durationHours: "16" }), { trainerId: a.trainerId }));
  await act(a, (db) => saveRecord(db, a, "certifications", null, form({ name: "CRISC", body: "ISACA", number: "123", issuedOn: "2020-01-01", validUntil: "2100-01-01" }), { trainerId: a.trainerId }));
  await act(a, (db) => saveProfile(db, a, PREFERENCES, form({ deliveryModes: ["offline", "online"], serviceTypes: ["inhouse"], audienceLevels: ["manager"], instructionLanguages: "Indonesia", industries: "Perbankan", regions: "Jabodetabek" }), false));
}

describe("Skenario penerimaan utama", () => {
  it("menahan undangan sampai syarat tata kelola privasi terpenuhi", async () => {
    const i = await act(t.admin, (db) => createInvitation(db, t.admin, { name: "Calon Tertahan", email: "tertahan@uji.example.invalid", phone: null, competencyId: null, language: "id", channel: "email", note: null }));
    await fails(sendInvitation(t.admin, i.id), /belum terpenuhi/);
    await act(t.admin, (db) => revokeInvitation(db, t.admin, i.id));
    await ready(t.dpo, t.approver);
  });
  it("1-3: admin mengirim undangan, trainer memverifikasi, dan token mati setelah aktivasi", async () => {
    const a = await invite("Rina Pratama", "rina@uji.example.invalid"); one = a.actor;
    expect(await viewInvitation(a.token)).toBeNull();
    const logs = await asSystem((db) => db.select().from(s.notificationLogs).where(eq(s.notificationLogs.templateCode, "invitation")));
    expect(logs.map((l) => `${l.channel}:${l.status}`).sort()).toEqual(["email:queued", "whatsapp:manual"]);
    // Isi pesan dan tautan tersimpan terenkripsi.
    expect(logs.some((l) => l.sealedBody.includes("undangan"))).toBe(false);
    two = (await invite("Bima Santoso", "bima@uji.example.invalid")).actor;
  });
  it("undangan tidak membuka profil yang sudah ada dan menolak kode salah", async () => {
    const i = await act(t.admin, (db) => createInvitation(db, t.admin, { name: "Rina Kedua", email: "rina@uji.example.invalid", phone: null, competencyId: null, language: "id", channel: "email", note: null }));
    const token = await sendInvitation(t.admin, i.id), { code } = await requestCode(token, "");
    await fails(activateInvitation(token, code === "000000" ? "111111" : "000000", "merpati-biru-terbang-77", true, "a".repeat(64)), /Kode tidak cocok/);
    await fails(activateInvitation(token, code, "merpati-biru-terbang-77", true, "a".repeat(64)), /sudah memiliki akun/);
    const again = await sendInvitation(t.admin, i.id);
    expect(await viewInvitation(token)).toBeNull(); expect(await viewInvitation(again)).not.toBeNull();
    await act(t.admin, (db) => revokeInvitation(db, t.admin, i.id)); expect(await viewInvitation(again)).toBeNull();
  });
  it("impor massal memeriksa semua baris sebelum menyimpan", async () => {
    const bad = await act(t.admin, (db) => importInvitations(db, t.admin, "nama,email,whatsapp,kode\nAni Contoh,ani@uji.example.invalid,,ERM\nBudi,salah,,ERM", "id", "email"));
    expect(bad).toMatchObject({ created: 0 }); expect(bad.problems[0]).toMatch(/Baris 3/);
    expect(await act(t.admin, (db) => importInvitations(db, t.admin, "Ani Contoh;ani@uji.example.invalid;0812 3456 7890;ERM", "id", "email"))).toMatchObject({ created: 1 });
  });
  it("4-5: trainer mengisi profil, verifikator memeriksa, dan trainer tidak dapat memverifikasi dirinya", async () => {
    await fails(act(one, (db) => submitProfile(db, one)), /Lengkapi dulu/);
    await fillProfile(one, "Rina Pratama"); await fillProfile(two, "Bima Santoso");
    await act(two, (db) => saveRecord(db, two, "skills", null, form({ competencyId: cyber, selfLevel: "4" }), { trainerId: two.trainerId }));
    for (const a of [one, two]) await act(a, (db) => submitProfile(db, a));
    await fails(act(one, (db) => db.update(s.trainerProfiles).set({ status: "active" }).where(eq(s.trainerProfiles.id, one.trainerId))), /Status profil/);
    const [own] = await act(one, (db) => db.update(s.trainerEducation).set({ verificationStatus: "verified" }).returning());
    expect(own!.verificationStatus).toBe("unverified");
    for (const a of [one, two]) {
      for (const [e, table] of [["education", s.trainerEducation], ["employment", s.trainerEmployment], ["experiences", s.trainerExperiences], ["certifications", s.trainerCertifications]] as const) for (const r of await act(t.verifier, (db) => db.select({ id: table.id }).from(table).where(eq(table.trainerId, a.trainerId)))) await act(t.verifier, (db) => verifyItem(db, t.verifier, e, r.id, "verified", null));
      for (const k of await act(t.verifier, (db) => db.select().from(s.trainerCompetencies).where(eq(s.trainerCompetencies.trainerId, a.trainerId)))) await act(t.verifier, (db) => verifySkill(db, t.verifier, k.id, a === one ? 5 : 4, "interview", "Wawancara dan portofolio"));
      await act(t.verifier, (db) => reviewProfile(db, t.verifier, a.trainerId, "active", null));
    }
    const inv = await asSystem((db) => db.select({ st: s.trainerInvitations.status }).from(s.trainerInvitations).where(eq(s.trainerInvitations.trainerId, one.trainerId)));
    expect(inv[0]!.st).toBe("approved");
    // Mengubah butir terverifikasi mengembalikannya ke belum diverifikasi.
    const [pub] = await act(one, (db) => db.select().from(s.trainerCertifications));
    await act(one, (db) => saveRecord(db, one, "certifications", pub!.id, form({ name: "CRISC", body: "ISACA", number: "124", issuedOn: "2020-01-01", validUntil: "2100-01-01", version: String(pub!.version) })));
    expect((await act(one, (db) => db.select().from(s.trainerCertifications)))[0]!.verificationStatus).toBe("unverified");
    await act(t.verifier, (db) => verifyItem(db, t.verifier, "certifications", pub!.id, "verified", null));
  });
  it("6-7: Claude menyusun draf hanya setelah persetujuan, dan trainer menyetujui versi yang terkunci", async () => {
    const cv = await act(t.admin, (db) => createCv(db, t.admin, { trainerId: one.trainerId, kind: "standard", language: "id" }));
    expect(cv.cvNo).toMatch(/^CV-\d{4}-\d{4}-V01$/);
    const c = contentOf(cv); expect(JSON.stringify(c)).not.toContain("Bank Rahasia"); expect(c.photo).toBe(false);
    const q = await act(t.admin, (db) => cvInput(db, "cv_polish", cv.id));
    await fails(runAi(t.admin, q), /Claude belum aktif/);
    await setting("ai.enabled", "on");
    await fails(runAi(t.admin, q), /tidak memberi persetujuan/); expect(seen.length).toBe(0);
    await act(one, (db) => recordConsent(db, one, one.trainerId, "ai_processing", "granted", EVIDENCE));
    // Jawaban dengan sertifikasi karangan harus tertahan.
    answer = () => ({ summary: "Praktisi risiko dengan sertifikasi CISSP dan pengalaman 25 tahun.", items: [], missing: [] });
    const bad = await runAi(t.admin, q); expect(bad.findings).toEqual(expect.arrayContaining(["CISSP", "25"]));
    await fails(act(t.admin, (db) => reviewAi(db, t.admin, bad.jobId, true, null)), /klaim yang tidak ada di sumber/);
    await act(t.admin, (db) => reviewAi(db, t.admin, bad.jobId, false, "Klaim karangan"));
    const sent = seen[0]!.user; for (const secret of ["rina@", "0812", "628123", "Rina Pratama", "Bank Rahasia"]) expect(sent, secret).not.toContain(secret);
    expect(seen[0]!.body).toMatchObject({ model: "claude-sonnet-5-6", output_config: { format: { type: "json_schema" } } });
    answer = (refs) => ({ summary: "[NAMA] adalah praktisi manajemen risiko perbankan yang aktif memfasilitasi pelatihan berbasis studi kasus.", items: refs.slice(0, 1).map((ref) => ({ ref, text: "Memimpin penerapan kerangka manajemen risiko." })).concat([{ ref: "employment:karangan", text: "Butir baru" }]), missing: [] });
    const good = await runAi(t.admin, q); expect(good.findings).toEqual([]);
    await act(t.admin, async (db) => { const j = await reviewAi(db, t.admin, good.jobId, true, null); await applyToCv(db, t.admin, cv.id, j.id, j.useCase, j.output as Record<string, unknown>); });
    const after = contentOf((await act(t.admin, (db) => loadCv(db, cv.id)))!); expect(after.summary).toMatch(/^Rina Pratama adalah .*berbasis studi kasus/); expect(JSON.stringify(after)).not.toContain("Butir baru");
    await fails(act(t.admin, (db) => editCv(db, t.admin, cv.id, { summary: "Hubungi saya di 0812-3456-7890 untuk informasi lebih lanjut tentang pelatihan." })), /nomor telepon/);
    await act(t.admin, (db) => sendCv(db, t.admin, cv.id));
    await fails(act(t.admin, (db) => db.update(s.trainerCvVersions).set({ status: "approved" }).where(eq(s.trainerCvVersions.id, cv.id))), /hanya dapat disetujui oleh trainer/);
    await act(one, (db) => decideCv(db, one, cv.id, "approved", null, EVIDENCE));
    const done = (await act(one, (db) => loadCv(db, cv.id)))!; expect(done.status).toBe("approved"); expect(done.pdfFileId && done.docxFileId).toBeTruthy();
    await fails(asSystem((db) => db.update(s.trainerCvVersions).set({ content: { ...after, summary: "Diubah diam-diam" } }).where(eq(s.trainerCvVersions.id, cv.id))), /sudah terkunci/);
    expect((await act(t.super, (db) => db.select().from(s.aiUsageLogs))).length).toBe(2);
  });
  it("8-9: matching memberi alasan, bukti, dan gerbang kelayakan", async () => {
    requirementId = await act(t.bd, (db) => saveRecord(db, t.bd, "requirements", null, form({ clientName: "PT Bank Klien Tbk", industry: "Perbankan", theme: "Enterprise Risk Management untuk pimpinan", participantLevel: "manager", startsOn: "2099-03-02", endsOn: "2099-03-03", language: "Indonesia", method: "offline", serviceType: "inhouse", status: "open", trainerFeeBudget: "10.000.000", budget: "80.000.000" })));
    await fails(runMatching(t.bd, requirementId), /minimal satu kompetensi/);
    await act(t.bd, (db) => db.insert(s.requirementCompetencies).values({ requirementId, competencyId: erm, minLevel: 4, mandatory: true }));
    await act(t.bd, (db) => db.insert(s.requirementCertifications).values({ requirementId, name: "CRISC", mandatory: true }));
    await act(one, (db) => setAvailability(db, one, "2099-03-01", "2099-03-10", "available", null));
    const r = await runMatching(t.bd, requirementId); expect(r).toMatchObject({ total: 2, eligible: 2 });
    const rows = await act(t.bd, (db) => latestRun(db, requirementId));
    expect(rows[0]!.trainerId).toBe(one.trainerId); expect(rows[0]!.score).toBeGreaterThan(rows[1]!.score); expect(rows[0]!.evidence.length).toBeGreaterThan(4); expect(rows[0]!.reason).toMatch(/Kuat pada/);
    const coi = await act(two, (db) => saveRecord(db, two, "conflicts", null, form({ organization: "Bank Klien", relationship: "Komisaris" }), { trainerId: two.trainerId }));
    await act(t.admin, (db) => db.update(s.conflictOfInterest).set({ status: "conflict", reviewedBy: t.admin.userId }).where(eq(s.conflictOfInterest.id, coi)));
    expect(await runMatching(t.bd, requirementId)).toMatchObject({ eligible: 1 });
    await act(t.admin, (db) => db.update(s.conflictOfInterest).set({ status: "cleared" }).where(eq(s.conflictOfInterest.id, coi)));
  });
  it("10-12: proposal diblokir sampai trainer menyetujui versi CV, lalu difinalkan oleh orang yang berwenang", async () => {
    proposalId = await act(t.bd, (db) => createProposal(db, t.bd, requirementId, "Program Enterprise Risk Management", "id"));
    candidateId = await act(t.bd, (db) => addCandidate(db, t.bd, proposalId, one.trainerId, "lead", null));
    const v = (await act(t.officer, (db) => loadProposal(db, proposalId)))!.p.version;
    await act(t.officer, (db) => saveProposal(db, t.officer, proposalId, { background: "Bank memerlukan penguatan budaya risiko.", approach: "Lokakarya dua hari.\n- Studi kasus\n- Simulasi", investment: "Sesuai lampiran penawaran." }, v));
    await fails(act(t.officer, (db) => submitProposal(db, t.officer, proposalId)), /belum mengonfirmasi ketersediaan.*belum diminta/);
    await act(t.bd, (db) => requestAvailability(db, t.bd, candidateId));
    await fails(act(t.bd, (db) => db.update(s.proposalTrainerCandidates).set({ status: "confirmed" }).where(eq(s.proposalTrainerCandidates.id, candidateId))), /hanya dapat dibuat oleh trainer/);
    await act(one, (db) => answerAvailability(db, one, candidateId, true, null));
    const cv = await act(t.officer, (db) => createCv(db, t.officer, { trainerId: one.trainerId, kind: "proposal", language: "id", proposalId }));
    await act(t.officer, (db) => sendCv(db, t.officer, cv.id));
    await act(t.officer, (db) => requestCvConsent(db, t.officer, candidateId, cv.id));
    await fails(act(t.officer, (db) => submitProposal(db, t.officer, proposalId)), /belum menyetujui penggunaan CV/);
    const [ask] = await act(one, (db) => db.select().from(s.proposalCvApprovals)); expect(ask!.recipient).toBe("PT Bank Klien Tbk");
    await fails(act(t.officer, (db) => db.update(s.proposalCvApprovals).set({ status: "approved" }).where(eq(s.proposalCvApprovals.id, ask!.id))), /hanya dapat dibuat oleh trainer/);
    await act(one, (db) => answerCvConsent(db, one, ask!.id, "approved", null, EVIDENCE));
    expect(await act(t.officer, (db) => problems(db, proposalId))).toEqual([]);
    await act(t.officer, (db) => submitProposal(db, t.officer, proposalId));
    await fails(act(t.officer, (db) => db.update(s.proposalRecords).set({ status: "approved", approvedBy: t.officer.userId }).where(eq(s.proposalRecords.id, proposalId))), /orang yang berbeda/);
    await fails(finalizeProposal(t.officer, proposalId), /disetujui manajemen/);
    await act(t.approver, (db) => decideProposal(db, t.approver, proposalId, true, null));
    await finalizeProposal(t.officer, proposalId);
    const p = (await act(t.officer, (db) => loadProposal(db, proposalId)))!.p; expect(p.status).toBe("finalized"); expect(p.pdfFileId && p.docxFileId).toBeTruthy();
  });
  it("13-14: penarikan persetujuan menghentikan penggunaan baru", async () => {
    const [c] = await act(one, (db) => db.select().from(s.consentRecords).where(eq(s.consentRecords.purpose, "proposal_cv")));
    await act(one, (db) => withdrawConsent(db, one, c!.id, "Berhalangan"));
    expect((await act(t.officer, (db) => problems(db, proposalId))).join()).toMatch(/menarik persetujuan/);
    await fails(act(t.officer, (db) => markSent(db, t.officer, proposalId, "Email resmi")), /menarik persetujuan/);
    expect((await act(t.officer, (db) => draftDocument(db, proposalId)))!.pdf.length).toBeGreaterThan(5000);
    const [w] = await act(t.dpo, (db) => db.select().from(s.consentWithdrawals)); expect(w!.reviewStatus).toBe("pending");
    // Trainer pengganti mengulang seluruh proses.
    await act(t.officer, (db) => moveProposal(db, t.officer, proposalId, "draft", "Ganti trainer"));
    await act(t.bd, (db) => replaceCandidate(db, t.bd, candidateId, "Persetujuan ditarik"));
    const id = await act(t.bd, (db) => addCandidate(db, t.bd, proposalId, two.trainerId, "lead", null));
    await fails(act(t.officer, (db) => submitProposal(db, t.officer, proposalId)), /Bima Santoso belum mengonfirmasi/);
    await act(t.bd, (db) => requestAvailability(db, t.bd, id)); await act(two, (db) => answerAvailability(db, two, id, true, null));
    const cv = await act(t.officer, (db) => createCv(db, t.officer, { trainerId: two.trainerId, kind: "proposal", language: "id", proposalId }));
    await act(t.officer, (db) => sendCv(db, t.officer, cv.id)); await act(t.officer, (db) => requestCvConsent(db, t.officer, id, cv.id));
    const [ask] = await act(two, (db) => db.select().from(s.proposalCvApprovals)); await act(two, (db) => answerCvConsent(db, two, ask!.id, "approved", null, EVIDENCE));
    await act(t.officer, (db) => submitProposal(db, t.officer, proposalId)); await act(t.approver, (db) => decideProposal(db, t.approver, proposalId, true, null)); await finalizeProposal(t.officer, proposalId);
    await act(t.officer, (db) => markSent(db, t.officer, proposalId, "Email resmi"));
    const d = await act(two, (db) => db.select().from(s.dataDisclosures)); expect(d).toHaveLength(1); expect(d[0]!.recipient).toBe("PT Bank Klien Tbk");
    expect(await act(one, (db) => db.select().from(s.dataDisclosures))).toHaveLength(0);
  });
  it("versi CV yang lebih baru membatalkan persetujuan lama", async () => {
    const cv = await act(t.officer, (db) => createCv(db, t.officer, { trainerId: two.trainerId, kind: "proposal", language: "id", proposalId }));
    await act(t.officer, (db) => sendCv(db, t.officer, cv.id)); await act(two, (db) => decideCv(db, two, cv.id, "approved", null, EVIDENCE));
    expect((await act(t.officer, (db) => problems(db, proposalId))).join()).toMatch(/Versi CV Bima Santoso berbeda/);
  });
  it("15: penugasan diterima trainer, bentrok ditolak, dan jadwal ulang meminta jawaban baru", async () => {
    const base = { trainerId: two.trainerId, proposalId, title: "ERM untuk pimpinan", clientName: "PT Bank Klien Tbk", role: "trainer", mode: "offline", location: "Jakarta", instructions: null };
    const a = await act(t.pm, (db) => requestAssignment(db, t.pm, { ...base, startsOn: "2099-03-02", endsOn: "2099-03-03" })); assignmentId = a.id;
    const b = await act(t.pm, (db) => requestAssignment(db, t.pm, { ...base, title: "Sesi bersamaan", startsOn: "2099-03-03", endsOn: "2099-03-04" }));
    await fails(act(t.pm, (db) => confirmAssignment(db, t.pm, a.id)), /belum menerima/);
    for (const x of [a, b]) await act(two, (db) => answerAssignment(db, two, x.id, true, null, EVIDENCE));
    await act(t.pm, (db) => confirmAssignment(db, t.pm, a.id));
    await fails(act(t.pm, (db) => confirmAssignment(db, t.pm, b.id)), /tanggal yang sama/);
    await fails(act(t.pm, (db) => requestAssignment(db, t.pm, { ...base, startsOn: "2099-03-03", endsOn: "2099-03-03" })), /bentrok/);
    await act(t.pm, (db) => reschedule(db, t.pm, b.id, "2099-04-01", "2099-04-02", "Permintaan klien"));
    expect((await act(two, (db) => db.select().from(s.trainerAssignments).where(eq(s.trainerAssignments.id, b.id))))[0]!.status).toBe("requested");
    expect(await act(two, (db) => db.select().from(s.trainingEvents))).toHaveLength(3);
    await fails(act(t.pm, (db) => completeAssignment(db, t.pm, a.id)), /hari terakhir pelatihan/);
    await act(t.pm, (db) => reschedule(db, t.pm, a.id, today(), today(), "Dimajukan klien")); await act(two, (db) => answerAssignment(db, two, a.id, true, null, EVIDENCE)); await act(t.pm, (db) => confirmAssignment(db, t.pm, a.id));
    await act(t.pm, (db) => completeAssignment(db, t.pm, a.id));
  });
  it("16: evaluasi diverifikasi orang lain, sampel kecil tidak dihitung, dan trainer dapat menanggapi", async () => {
    const scores = { mastery: 5, clarity: 4, engagement: 5 };
    const small = await act(t.pm, (db) => recordEvaluation(db, t.pm, { assignmentId, source: "participant", scores, sampleSize: 2, comment: null }));
    const big = await act(t.pm, (db) => recordEvaluation(db, t.pm, { assignmentId, source: "client", scores: { mastery: 4, clarity: 4, engagement: 4 }, sampleSize: 1, comment: "Baik" }));
    for (const e of [small, big]) await act(t.approver, (db) => decideEvaluation(db, t.approver, e.id, "verified", null));
    const p = await act(two, (db) => performance(db, two.trainerId)); expect(p.average).toBe(4); expect(p.samples).toBe(1);
    await act(two, (db) => respondEvaluation(db, two, big.id, "Terima kasih, studi kasus akan ditambah.", true));
    await fails(act(two, (db) => db.update(s.trainerEvaluations).set({ average: 5 }).where(eq(s.trainerEvaluations.id, big.id))), /hanya dapat diubah oleh petugas/);
    await act(t.approver, (db) => decideEvaluation(db, t.approver, big.id, "verified", "Sudah ditinjau bersama klien"));
  });
  it("17: honorarium melalui verifikasi, persetujuan, dan pencatatan oleh orang berbeda", async () => {
    await fails(act(one, (db) => saveAdministrative(db, one, { legalName: "Rina Pratama", bankName: "Bank Contoh", accountHolder: "Rina Pratama", accountNumber: "1234567890" })), /setelah ada kontrak atau penugasan/);
    await act(two, (db) => saveAdministrative(db, two, { legalName: "Bima Santoso", bankName: "Bank Contoh", accountHolder: "Bima Santoso", accountNumber: "9988776655", npwp: "1234567890123456" }));
    const [raw] = await asSystem((db) => db.select().from(s.trainerAdministrative)); expect(raw!.sealed).not.toContain("9988776655"); expect(raw!.accountHint).toBe("•••• 6655");
    expect(await act(t.bd, (db) => db.select().from(s.trainerAdministrative))).toHaveLength(0);
    expect((await act(t.finance, (db) => openAdministrative(db, t.finance, two.trainerId)))!.data.accountNumber).toBe("9988776655");
    const ctr = await act(t.admin, (db) => saveRecord(db, t.admin, "contracts", null, form({ trainerId: two.trainerId, kind: "agreement", title: "Perjanjian Associate Trainer", body: "Naskah uji." })));
    expect(await act(two, (db) => db.select().from(s.trainerContracts))).toHaveLength(0);
    await act(t.admin, (db) => db.update(s.trainerContracts).set({ status: "sent" }).where(eq(s.trainerContracts.id, ctr)));
    await act(two, (db) => answerContract(db, two, ctr, true, EVIDENCE));
    await act(two, (db) => submitInvoice(db, two, { assignmentId, gross: 10_000_000, reimbursement: 500_000, trainerReference: "BS-01", note: null, fileId: null }));
    const [inv] = await act(t.finance, (db) => db.select().from(s.trainerInvoices));
    await fails(act(t.approver, (db) => decideInvoice(db, t.approver, inv!.id, true, null)), /Status tagihan/);
    await act(t.finance, (db) => verifyInvoice(db, t.finance, inv!.id, 250_000, "PPh 21 sesuai perhitungan Finance"));
    await fails(act(t.finance, (db) => recordPayment(db, t.finance, inv!.id, "2099-03-20", "TRF-1")), /sudah disetujui/);
    await fails(act(t.finance, (db) => decideInvoice(db, t.finance, inv!.id, true, null)), /orang yang berbeda/);
    await act(t.approver, (db) => decideInvoice(db, t.approver, inv!.id, true, null));
    await act(t.finance, (db) => recordPayment(db, t.finance, inv!.id, "2099-03-20", "TRF-1"));
    expect((await act(two, (db) => db.select().from(s.trainerPayments)))[0]!.amount).toBe(10_250_000);
  });
  it("18: permintaan hak data memiliki tenggat, dan penghapusan memerlukan dua orang serta menghormati legal hold", async () => {
    const r = await act(one, (db) => openRequest(db, one, "deletion", "Saya ingin berhenti."));
    expect(r.caseNo).toMatch(/^DSR-/); expect(r.dueAt.getTime() - Date.now()).toBeLessThanOrEqual(72 * 3_600_000);
    const copy = await exportData(one.trainerId); expect(copy.persetujuan).toHaveLength(3); expect(JSON.stringify(copy)).not.toContain("bima@");
    await act(t.dpo, (db) => placeHold(db, t.dpo, one.trainerId, "Sengketa kontrak contoh"));
    await act(t.dpo, (db) => proposeDeletion(db, t.dpo, one.trainerId, "Permintaan subjek data"));
    const [q] = await act(t.dpo, (db) => db.select().from(s.dataDeletionRequests));
    await fails(act(t.dpo, (db) => decideDeletion(db, t.dpo, q!.id, true)), /orang yang berbeda/);
    await act(t.approver, (db) => decideDeletion(db, t.approver, q!.id, true));
    await fails(act(t.dpo, (db) => executeDeletion(db, t.dpo, q!.id)), /legal hold/);
    const [h] = await act(t.dpo, (db) => db.select().from(s.legalHolds)); await act(t.dpo, (db) => releaseHold(db, t.dpo, h!.id));
    await act(t.dpo, (db) => executeDeletion(db, t.dpo, q!.id));
    await act(t.dpo, (db) => resolveRequest(db, t.dpo, r.id, "resolved", "Data profesional dihapus dan identitas dianonimkan."));
    const rest = await exportData(one.trainerId); expect(JSON.stringify(rest.profil)).not.toContain("Rina"); expect(rest.pendidikan).toHaveLength(0); expect((rest.persetujuan as unknown[]).length).toBe(3);
    expect((await asSystem((db) => db.select().from(s.files).where(eq(s.files.trainerId, one.trainerId)))).length).toBe(0);
  });
  it("insiden data pribadi memulai tenggat 3 x 24 jam dan tidak dapat ditutup sebelum lembaga diberi tahu", async () => {
    const i = await act(t.dpo, (db) => openIncident(db, t.dpo, { title: "Akses tidak sah", severity: "high", description: "Akun staf dipakai pihak lain.", personalData: true, detectedAt: new Date() }));
    await act(t.dpo, (db) => advanceIncident(db, t.dpo, i.id, "impact_assessment", "Kegagalan dipastikan", { confirmed: true, dataAffected: "Email dan nama", rootCause: "Kata sandi bocor", correctiveAction: "Wajib MFA" }));
    const [x] = await act(t.dpo, (db) => db.select().from(s.securityIncidents)); expect(x!.notifyDueAt!.getTime() - x!.confirmedAt!.getTime()).toBe(72 * 3_600_000);
    await fails(act(t.dpo, (db) => advanceIncident(db, t.dpo, i.id, "post_review", "Selesai ditinjau", { close: true })), /lembaga belum dicatat/);
    await act(t.dpo, (db) => advanceIncident(db, t.dpo, i.id, "post_review", "Selesai ditinjau", { authorityNotified: true, close: true }));
  });
  it("19: seluruh tindakan tercatat pada rantai audit yang utuh", async () => {
    const { rows } = await asSystem((db) => db.execute<{ checked: string; broken_at: string | null }>(sql`select * from verify_audit_chain()`));
    expect(Number(rows[0]!.checked)).toBeGreaterThan(80); expect(rows[0]!.broken_at).toBeNull();
    expect((await act(two, (db) => consentStates(db, two.trainerId))).find((c) => c.purpose === "onboarding")!.active).toBe(true);
  });
  it("matching menilai semua trainer dan melaporkan jumlah sebenarnya, walau hanya 30 teratas yang disimpan", async () => {
    const db = new Client({ connectionString: `${process.env.TEST_PG_URL ?? "postgresql://postgres@127.0.0.1:5433"}/rtiatms_test` }); await db.connect();
    const cols = (await db.query("select string_agg(quote_ident(column_name), ',') c from information_schema.columns where table_schema = 'public' and table_name = 'trainer_profiles' and column_name not in ('id', 'trainer_no') and is_generated = 'NEVER'")).rows[0].c;
    await db.query("set session_replication_role = replica"); await db.query(`insert into trainer_profiles (id, trainer_no, ${cols}) select gen_random_uuid(), 'TRN-9999-' || g, ${cols} from trainer_profiles, generate_series(1, 40) g where id = $1`, [two.trainerId]); await db.end();
    expect(await runMatching(t.bd, requirementId)).toMatchObject({ total: 41, saved: 30 }); expect(await act(t.bd, (x) => latestRun(x, requirementId))).toHaveLength(30);
  });
});
