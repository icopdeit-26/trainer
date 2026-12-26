import { and, count, eq, gte, inArray, isNull, ne } from "drizzle-orm";
import Link from "next/link";
import { Badge, Bar, PageHead, Panel, Stat, Stats } from "@/components/ui";
import { conflictOfInterest, proposalCvApprovals, trainerAssignments, trainerContracts, trainerCvVersions, trainerInvoices, trainerNda } from "@/db/schema";
import { asActor, requireTrainer } from "@/lib/auth";
import { fmtRange, today } from "@/lib/labels";
import { completeness, loadProfile } from "@/lib/onboarding";
import { myProposals } from "@/lib/proposals";

export default async function PortalHome() {
  const a = await requireTrainer();
  const d = await asActor(a, async (db) => {
    const one = async (q: Promise<{ n: number }[]>) => (await q)[0]!.n;
    return { p: (await loadProfile(db, a.trainerId))!, c: await completeness(db, a.trainerId), cv: await db.select().from(trainerCvVersions).where(eq(trainerCvVersions.status, "awaiting_trainer")), asks: await db.select().from(proposalCvApprovals).where(eq(proposalCvApprovals.status, "requested")), proposals: (await myProposals(db)).filter((x) => x.status === "availability_requested"),
      work: await db.select().from(trainerAssignments).where(and(inArray(trainerAssignments.status, ["requested", "accepted", "confirmed"]), gte(trainerAssignments.endsOn, today()))).orderBy(trainerAssignments.startsOn).limit(5), contracts: await one(db.select({ n: count() }).from(trainerContracts).where(eq(trainerContracts.status, "sent"))), nda: await one(db.select({ n: count() }).from(trainerNda).where(eq(trainerNda.status, "sent"))),
      invoices: await one(db.select({ n: count() }).from(trainerInvoices).where(inArray(trainerInvoices.status, ["submitted", "verified", "approved"]))), coi: await one(db.select({ n: count() }).from(conflictOfInterest).where(and(isNull(conflictOfInterest.deletedAt), ne(conflictOfInterest.status, "ended")))) };
  });
  const editing = ["onboarding", "revision_required"].includes(d.p.status);
  const todo: [string, string, string][] = [
    ...(editing ? [["Lengkapi profil", d.p.status === "revision_required" ? `Catatan peninjau: ${d.p.reviewNote}` : `${d.c.missing.filter((m) => m.required).length} bagian wajib belum diisi`, "/portal/profil"] as [string, string, string]] : []),
    ...d.cv.filter((v) => !d.asks.some((q) => q.cvVersionId === v.id)).map((v) => [`Periksa ${v.cvNo}`, "CV menunggu persetujuan Anda", `/portal/cv/${v.id}`] as [string, string, string]), ...d.asks.map((q) => ["Putuskan penggunaan CV", `${q.purpose}. Penerima: ${q.recipient}`, `/portal/persetujuan/${q.id}`] as [string, string, string]),
    ...d.proposals.map((x) => ["Konfirmasi ketersediaan", `${x.theme}, ${x.starts_on ? fmtRange(x.starts_on, x.ends_on) : "jadwal menyusul"}`, "/portal/proposal"] as [string, string, string]), ...d.work.filter((w) => w.status === "requested").map((w) => [`Jawab penugasan ${w.assignmentNo}`, `${w.title}, ${fmtRange(w.startsOn, w.endsOn)}`, "/portal/penugasan"] as [string, string, string]), ...(d.contracts + d.nda ? [["Baca perjanjian", `${d.contracts + d.nda} dokumen menunggu jawaban`, "/portal/kontrak"] as [string, string, string]] : []),
  ];
  return (
    <>
      <PageHead title={`Halo, ${d.p.professionalName || d.p.fullName}`} intro={<span className="inline-flex flex-wrap items-center gap-3">{d.p.trainerNo} <Badge value={d.p.status} /></span>} />
      <div className="mb-9 max-w-xl"><Bar value={d.c.percent} label="Kelengkapan profil" /></div>
      <Panel title="Perlu Anda tindak lanjuti">{todo.length ? <ul>{todo.map(([t, s, h], i) => <li key={i} className="flex flex-wrap items-center justify-between gap-3 border-b border-line py-4 last:border-0"><span className="min-w-0"><span className="font-semibold">{t}</span><span className="block text-sm text-muted">{s}</span></span><Link href={h} className="btn btn-primary btn-sm">Buka</Link></li>)}</ul> : <p className="py-3 text-muted">{d.p.status === "active" ? "Tidak ada yang menunggu. Perbarui kalender Anda supaya tim dapat mencocokkan jadwal." : "Profil Anda sedang diperiksa tim RTI Institute."}</p>}</Panel>
      <Stats><Stat value={d.work.filter((w) => w.status === "confirmed").length} label="Penugasan mendatang" href="/portal/penugasan" /><Stat value={d.asks.length} label="Permintaan persetujuan CV" href="/portal/persetujuan" /><Stat value={d.invoices} label="Tagihan diproses" href="/portal/honorarium" /><Stat value={d.coi} label="Benturan kepentingan dideklarasikan" href="/portal/kontrak" /></Stats>
      {d.work.length > 0 && <Panel title="Jadwal terdekat"><ul>{d.work.map((w) => <li key={w.id} className="flex flex-wrap justify-between gap-2 border-b border-line py-3 last:border-0"><span><span className="font-semibold">{w.title}</span><span className="block text-sm text-muted">{w.clientName}{w.location ? `, ${w.location}` : ""}</span></span><span className="text-right">{fmtRange(w.startsOn, w.endsOn)}<br /><Badge value={w.status} /></span></li>)}</ul></Panel>}
    </>
  );
}
