import { cvDate, sections, TITLES, words, type CvContent, type CvMeta } from "@/lib/cv-content";

/** Pratinjau HTML yang memakai urutan dan isi yang sama dengan PDF dan DOCX. */
export function CvView({ c, m, photo }: { c: CvContent; m: CvMeta; photo?: string | null }) {
  const w = words(m.language), side: [string, string[]][] = [[w.competencies, c.competencies.map((k) => k.name)], [w.industries, c.industries], [w.languages, c.languages], [w.services, c.services]];
  return (
    <article className="cv-sheet" lang={m.language === "en" ? "en" : "id"}>
      <div className="flex flex-wrap items-start justify-between gap-5"><div className="min-w-0"><p className="text-sm font-semibold text-muted">{m.language === "en" ? TITLES[m.kind][1] : TITLES[m.kind][0]}</p><h2 className="mt-1 text-[2rem]">{c.name}</h2>{c.titles && <p className="text-muted">{c.titles}</p>}<p className="mt-2 text-lg font-semibold text-navy">{c.headline}</p>{c.base && <p className="text-sm text-muted">{c.base}</p>}</div>{c.photo && photo && <img src={photo} alt={`Foto ${c.name}`} width={104} height={120} className="hex h-[7.5rem] w-[6.5rem] object-cover" />}</div>
      <div className="mt-6 grid gap-8 md:grid-cols-[minmax(0,1fr)_13rem]">
        <div className="min-w-0">
          <h3 className="mb-1 text-xl">{w.summary}</h3>{c.summary.split(/\n+/).map((p, i) => <p key={i} className="mb-2">{p}</p>)}
          {sections(c, m).map((s) => <section key={s.title} className="mt-6"><h3 className="mb-2 text-xl">{s.title}</h3>{s.items.map((i) => <div key={i.ref} className="mb-3"><p className="flex justify-between gap-4 font-semibold"><span>{i.title}</span>{i.when && <span className="shrink-0 text-sm font-normal text-muted">{i.when}</span>}</p>{i.sub && <p className="text-sm text-muted">{i.sub}</p>}{i.text?.split(/\n+/).map((t, k) => <p key={k} className="mt-0.5 text-[0.95rem]">{t}</p>)}</div>)}</section>)}
        </div>
        <aside className="text-sm md:border-l md:border-line md:pl-6">{side.filter(([, v]) => v.length).map(([t, v]) => <div key={t} className="mb-5"><h3 className="mb-1.5 font-sans text-sm font-bold">{t}</h3><ul className="grid gap-1">{v.map((x) => <li key={x}>{x}</li>)}</ul></div>)}</aside>
      </div>
      <p className="mt-7 border-t border-line pt-3 text-xs text-muted">{m.cvNo} · {w.updated} {cvDate(m)}</p>
    </article>
  );
}
