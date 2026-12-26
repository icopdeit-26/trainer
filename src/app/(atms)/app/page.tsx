import Link from "next/link";
import { Bar, Filters, PageHead, Panel, Select, Stat, Stats, Field } from "@/components/ui";
import { asActor, can, requireActor } from "@/lib/auth";
import { addDays, fmtMoney, fmtNumber, label, today } from "@/lib/labels";
import { dashboard, filterOptions } from "@/lib/metrics";
import { isId, refOptions } from "@/lib/records";

type Q = Record<"dari" | "sampai" | "kompetensi" | "industri" | "kota", string | undefined>;
const Bars = ({ rows }: { rows: { label: string; n: number }[] }) => { const max = Math.max(1, ...rows.map((r) => r.n)); return rows.length ? <ul className="grid gap-2.5">{rows.map((r) => <li key={r.label}><div className="flex justify-between text-sm"><span>{label(r.label)}</span><span className="font-semibold tabular-nums">{r.n}</span></div><meter min={0} max={max} value={r.n} aria-label={`${label(r.label)}: ${r.n}`} /></li>)}</ul> : <p className="text-muted">Belum ada data.</p>; };
export default async function Dashboard({ searchParams }: { searchParams: Promise<Q> }) {
  const a = await requireActor("staff"), q = await searchParams, date = (v: string | undefined, d: string) => (/^\d{4}-\d\d-\d\d$/.test(v ?? "") ? v! : d), from = date(q.dari, addDays(today(), -90)), to = date(q.sampai, today());
  const { d, o, comps } = await asActor(a, async (db) => ({ d: await dashboard(db, { from, to, competencyId: isId(q.kompetensi ?? "") ? q.kompetensi : undefined, industry: q.industri || undefined, city: q.kota || undefined }), o: await filterOptions(db), comps: await refOptions(db, "competencies") }));
  const days = Math.max(1, (Date.parse(to) - Date.parse(from)) / 86_400_000 + 1), util = d.trainers.active ? (d.busy.days! / (d.trainers.active * days * (5 / 7))) * 100 : 0;
  return (
    <><PageHead title="Dasbor" intro="Dihitung langsung dari data yang berwenang Anda lihat." />
      <Filters placeholder="" q={undefined}><Field label="Dari" name="dari" type="date" defaultValue={from} /><Field label="Sampai" name="sampai" type="date" defaultValue={to} /><Select name="kompetensi" label="Kompetensi" value={q.kompetensi} options={comps} blank="Semua" /><Select name="industri" label="Industri" value={q.industri} options={o.industries.map((x) => [x, x])} blank="Semua" /><Select name="kota" label="Kota" value={q.kota} options={o.cities.map((x) => [x, x])} blank="Semua" /></Filters>
      <div className="h-8" />
      {can(a, "trainers.read") && <Stats><Stat value={d.trainers.total} label="Total trainer" href="/app/trainer" /><Stat value={d.trainers.active} label="Trainer aktif" href="/app/trainer?status=active" /><Stat value={d.trainers.verifying} label="Menunggu verifikasi" href="/app/trainer?status=submitted" /><Stat value={d.trainers.onboarding} label="Masih mengisi profil" href="/app/trainer?status=onboarding" /></Stats>}
      <Stats>{can(a, "invitations.read") && <Stat value={d.work.invited} label="Undangan aktif" href="/app/undangan" />}{can(a, "cv.read") && <Stat value={d.work.cv} label="CV menunggu trainer" />}{can(a, "proposals.read") && <Stat value={d.work.consent} label="Persetujuan proposal menunggu" href="/app/proposal" />}{can(a, "assignments.read") && <Stat value={d.work.upcoming} label="Penugasan mendatang" href="/app/penugasan" />}{can(a, "trainers.read") && <Stat value={d.work.expiring} label="Sertifikasi berakhir dalam 90 hari" href="/app/trainer?sertifikasi=1" />}{can(a, "invoices.read") && <Stat value={fmtMoney(d.money.amount)} label={`Belum dibayar, ${d.money.open} tagihan`} href="/app/keuangan" />}{can(a, "privacy.read") && <Stat value={d.privacy.dsr} label={d.privacy.late ? `Permintaan privasi, ${d.privacy.late} lewat tenggat` : "Permintaan privasi terbuka"} href="/app/privasi" alert={d.privacy.late! > 0} />}{can(a, "incidents.read") && <Stat value={d.privacy.incidents} label="Insiden terbuka" href="/app/insiden" alert={d.privacy.incidents! > 0} />}</Stats>
      <div className="grid gap-x-12 md:grid-cols-2">
        <Panel title="Kompetensi"><Bars rows={d.byCompetency} /></Panel><Panel title="Industri"><Bars rows={d.byIndustry} /></Panel><Panel title="Domisili"><Bars rows={d.byCity} /></Panel><Panel title="Ketersediaan hari ini"><Bars rows={d.availability} /></Panel>
        <Panel title="Utilisasi dan kinerja"><div className="grid gap-5"><Bar value={Math.min(100, util)} label="Hari tugas dibanding hari kerja trainer aktif" /><Bar value={d.trainers.completeness!} label="Rata-rata kelengkapan profil" />{can(a, "evaluations.read") && <p>Rata-rata evaluasi terverifikasi: <strong>{d.perf.n ? `${fmtNumber(d.perf.avg, 2)} dari 5` : "belum ada"}</strong></p>}</div></Panel>
        {(can(a, "ai.configure") || can(a, "reports.read")) && <Panel title="Claude AI pada periode ini"><p>{d.ai.calls} panggilan, biaya US${fmtNumber(d.ai.cost, 2)}. {can(a, "ai.use") && <Link className="font-semibold text-royal underline" href="/app/ai">Lihat rincian</Link>}</p></Panel>}
      </div></>
  );
}
