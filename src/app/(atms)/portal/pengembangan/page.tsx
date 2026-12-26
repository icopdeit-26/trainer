import { and, asc, eq, isNull } from "drizzle-orm";
import { Badge, PageHead, Panel, Table } from "@/components/ui";
import { competencyTaxonomy, trainerCertifications, trainerCompetencies, trainerDevelopmentPlans } from "@/db/schema";
import { asActor, requireTrainer } from "@/lib/auth";
import { fmtDate, label, levelName, today } from "@/lib/labels";

export default async function Development() {
  const a = await requireTrainer(), d = await asActor(a, async (db) => ({ plans: await db.select().from(trainerDevelopmentPlans).where(isNull(trainerDevelopmentPlans.deletedAt)).orderBy(asc(trainerDevelopmentPlans.dueOn)), skills: (await db.select({ s: trainerCompetencies, k: competencyTaxonomy.name }).from(trainerCompetencies).innerJoin(competencyTaxonomy, eq(competencyTaxonomy.id, trainerCompetencies.competencyId)).where(isNull(trainerCompetencies.deletedAt))).map((x) => ({ ...x, id: x.s.id })), certs: await db.select().from(trainerCertifications).where(and(isNull(trainerCertifications.deletedAt))).orderBy(asc(trainerCertifications.validUntil)) }));
  return (
    <><PageHead title="Rencana pengembangan" intro="Disusun dari kompetensi dan evaluasi yang sudah diverifikasi." />
      <Panel title="Kegiatan" flush><Table rows={d.plans} empty="Belum ada rencana. Tim RTI Institute akan menyusunnya bersama Anda." columns={[{ head: "Kegiatan", cell: (r) => <>{r.title}<span className="block text-sm text-muted">{r.rationale}</span></> }, { head: "Jenis", cell: (r) => label(r.kind) }, { head: "Target", cell: (r) => fmtDate(r.dueOn) }, { head: "Status", cell: (r) => <Badge value={r.status} /> }]} /></Panel>
      <Panel title="Peta kompetensi" flush><Table rows={d.skills} empty="Belum ada kompetensi." columns={[{ head: "Kompetensi", cell: (r) => r.k }, { head: "Penilaian diri", cell: (r) => levelName(r.s.selfLevel) }, { head: "Terverifikasi RTI", cell: (r) => (r.s.verifiedLevel ? levelName(r.s.verifiedLevel) : "Belum dinilai") }]} /></Panel>
      <Panel title="Masa berlaku sertifikasi" flush><Table rows={d.certs} empty="Belum ada sertifikasi." columns={[{ head: "Sertifikasi", cell: (r) => r.name }, { head: "Berlaku sampai", cell: (r) => (r.validUntil ? fmtDate(r.validUntil) : "Tanpa batas") }, { head: "Status", cell: (r) => <Badge value={r.validUntil && r.validUntil < today() ? "expired" : "active"} /> }]} /></Panel></>
  );
}
