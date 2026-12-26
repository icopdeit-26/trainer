import { fmtNumber } from "@/lib/labels";
import { Bar } from "./ui";

/** Ringkasan kinerja: rata-rata per indikator dan tren per penugasan. Skala 1 sampai 5. */
export function PerformanceView({ p }: { p: { average: number | null; samples: number; min: number; by: { key: string; name: string; value: number }[]; trend: { label: string; value: number }[] } }) {
  if (p.average === null) return <p className="py-3 text-muted">Belum cukup evaluasi terverifikasi. Evaluasi peserta baru dihitung bila ada minimal {p.min} responden.</p>;
  const W = 560, H = 150, x = (i: number) => (p.trend.length === 1 ? W / 2 : 30 + (i * (W - 60)) / (p.trend.length - 1)), y = (v: number) => H - 24 - ((v - 1) / 4) * (H - 50);
  return (
    <div className="grid gap-8 lg:grid-cols-2"><div><p><span className="font-serif text-5xl text-navy">{fmtNumber(p.average, 2)}</span> <span className="text-muted">dari 5, {p.samples} responden</span></p><div className="mt-5 grid gap-3">{p.by.map((b) => <Bar key={b.key} value={b.value * 20} label={`${b.name} (${fmtNumber(b.value, 1)})`} />)}</div></div>
      <figure><figcaption className="font-semibold">Rata-rata per penugasan</figcaption><svg viewBox={`0 0 ${W} ${H}`} className="mt-3 w-full" role="img" aria-label={p.trend.map((t) => `${t.label}: ${fmtNumber(t.value, 2)}`).join("; ")}>{[1, 3, 5].map((v) => <g key={v}><line x1="22" x2={W} y1={y(v)} y2={y(v)} stroke="#e4ded1" /><text x="4" y={y(v) + 4} fontSize="11" fill="#56637a">{v}</text></g>)}<polyline fill="none" stroke="#10243a" strokeWidth="2.5" points={p.trend.map((t, i) => `${x(i)},${y(t.value)}`).join(" ")} />{p.trend.map((t, i) => <g key={t.label}><circle cx={x(i)} cy={y(t.value)} r="5" fill="#f28c18" stroke="#fff" strokeWidth="1.5" /><text x={x(i)} y={y(t.value) - 11} fontSize="12" textAnchor="middle" fill="#131f2e">{fmtNumber(t.value, 1)}</text></g>)}</svg></figure></div>
  );
}
