import { desc } from "drizzle-orm";
import Link from "next/link";
import { ActionForm, Submit } from "@/components/forms";
import { Badge, Field, PageHead, Panel, Table } from "@/components/ui";
import { dataDisclosures, proposalCvApprovals, trainerCvVersions } from "@/db/schema";
import { asActor, requireTrainer } from "@/lib/auth";
import { fmtDate, fmtDateTime, fmtRange, label } from "@/lib/labels";
import { myProposals } from "@/lib/proposals";
import { answerProposal } from "../actions";

export default async function MyProposals() {
  const a = await requireTrainer(), d = await asActor(a, async (db) => ({ list: await myProposals(db), asks: await db.select().from(proposalCvApprovals).orderBy(desc(proposalCvApprovals.createdAt)), out: await db.select().from(dataDisclosures).orderBy(desc(dataDisclosures.createdAt)), cvs: new Map((await db.select({ id: trainerCvVersions.id, no: trainerCvVersions.cvNo }).from(trainerCvVersions)).map((x) => [x.id, x.no])) }));
  const waiting = d.list.filter((x) => x.status === "availability_requested");
  return (
    <><PageHead title="Partisipasi proposal" intro="Anda diajukan kepada klien hanya setelah mengonfirmasi jadwal dan menyetujui CV." />
      <Panel title="Menunggu konfirmasi jadwal">{waiting.length ? waiting.map((x) => <div key={x.candidate_id} className="border-b border-line py-5 last:border-0"><h3 className="text-xl">{x.theme}</h3><p className="mt-1 text-muted">{x.recipient}. {x.starts_on ? fmtRange(x.starts_on, x.ends_on) : "Jadwal menyusul"}. {label(x.method)}{x.location ? `, ${x.location}` : ""}. Peran: {label(x.role).toLowerCase()}.</p><ActionForm action={answerProposal} className="mt-4 grid gap-4 md:max-w-2xl" label={`Jawab ${x.theme}`}><input type="hidden" name="id" value={x.candidate_id} /><Field label="Catatan" name="note" id={`n-${x.candidate_id}`} /><div className="flex flex-wrap gap-3"><Submit name="answer" value="ya">Saya tersedia</Submit><Submit name="answer" value="tidak" className="btn btn-line">Tidak tersedia</Submit></div></ActionForm></div>) : <p className="py-3 text-muted">Tidak ada permintaan baru.</p>}</Panel>
      <Panel title="Persetujuan CV" flush><Table rows={d.asks} empty="Belum ada permintaan." columns={[{ head: "Keperluan", cell: (r) => <Link className="font-semibold text-royal underline" href={`/portal/persetujuan/${r.id}`}>{r.purpose}</Link> }, { head: "Penerima", cell: (r) => r.recipient }, { head: "Berlaku sampai", cell: (r) => fmtDate(r.expiresAt) }, { head: "Status", cell: (r) => <Badge value={r.status} /> }]} /></Panel>
      <Panel title="CV yang sudah dibagikan" note="Catatan pengungkapan data Anda kepada pihak lain." flush><Table rows={d.out} empty="Belum ada CV yang dibagikan." columns={[{ head: "CV", cell: (r) => d.cvs.get(r.cvVersionId ?? "") ?? "–" }, { head: "Penerima", cell: (r) => r.recipient }, { head: "Jalur", cell: (r) => r.channel }, { head: "Waktu", cell: (r) => fmtDateTime(r.createdAt) }]} /></Panel>
      <Panel title="Riwayat" flush><Table rows={d.list.filter((x) => x.status !== "availability_requested").map((x) => ({ ...x, id: x.candidate_id }))} empty="Belum ada riwayat." columns={[{ head: "Proposal", cell: (r) => `${r.proposal_no}, ${r.title}` }, { head: "Klien", cell: (r) => r.recipient }, { head: "Jawaban Anda", cell: (r) => <Badge value={r.status} /> }, { head: "Status proposal", cell: (r) => <Badge value={r.proposal_status} /> }]} /></Panel></>
  );
}
