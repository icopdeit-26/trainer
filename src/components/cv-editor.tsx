import type { FormState } from "@/lib/action";
import { words, type CvContent, type CvItem, type CvMeta } from "@/lib/cv-content";
import { ActionForm, Submit } from "./forms";
import { Area, Field } from "./ui";

/** Penyunting hanya mengubah redaksi dan memilih butir; menambah butir dilakukan di profil. */
export function CvEditor({ id, c, m, action }: { id: string; c: CvContent; m: CvMeta; action: (s: FormState, f: FormData) => Promise<FormState> }) {
  const w = words(m.language), group = (title: string, items: CvItem[], text: boolean) => items.length > 0 && (
    <fieldset key={title} className="border-t border-line pt-4"><legend className="pr-3 font-serif text-xl">{title}</legend><div className="grid gap-4">{items.map((i) => <div key={i.ref}><label className="flex gap-3"><input type="checkbox" name="include" value={i.ref} defaultChecked className="mt-1" /><span><span className="font-semibold">{i.title}</span><span className="block text-sm text-muted">{[i.sub, i.when].filter(Boolean).join(" · ")}{!i.verified && " · belum diverifikasi"}</span></span></label>{text && i.text && <textarea name={`text:${i.ref}`} aria-label={`Uraian ${i.title}`} defaultValue={i.text} rows={3} className="input mt-2" />}</div>)}</div></fieldset>);
  return (
    <ActionForm action={action} className="grid gap-6" label="Sunting CV"><input type="hidden" name="id" value={id} />
      <Field label="Headline" name="headline" defaultValue={c.headline} required maxLength={200} /><Area label="Ringkasan" name="summary" defaultValue={c.summary} rows={6} required maxLength={3000} />
      {c.photo && <label className="flex items-center gap-3"><input type="checkbox" name="photo" defaultChecked />Tampilkan foto</label>}
      <fieldset className="border-t border-line pt-4"><legend className="pr-3 font-serif text-xl">{w.competencies}</legend><div className="flex flex-wrap gap-x-6">{c.competencies.map((k) => <label key={k.ref} className="flex min-h-11 items-center gap-2.5"><input type="checkbox" name="include" value={k.ref} defaultChecked />{k.name}</label>)}</div></fieldset>
      {group(w.employment, c.employment, true)}{group(w.training, c.training, true)}{group(w.projects, c.projects, true)}{group(w.certifications, c.certifications, false)}{group(w.education, c.education, false)}{group(w.publications, c.publications, false)}
      <div><Submit>Simpan draf</Submit></div>
    </ActionForm>
  );
}
