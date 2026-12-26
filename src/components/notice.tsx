/** Naskah sederhana: "## " menjadi subjudul, sisanya paragraf. Tidak ada HTML dari naskah yang dirender. */
export function Notice({ body }: { body: string }) {
  return <div className="prose-notice">{body.split(/\n{2,}|\n(?=## )/).map((b, i) => (b.startsWith("## ") ? <div key={i}><h2>{b.slice(3).split("\n")[0]}</h2>{b.split("\n").slice(1).map((l, k) => <p key={k}>{l}</p>)}</div> : b.split("\n").map((l, k) => <p key={`${i}-${k}`}>{l}</p>)))}</div>;
}
