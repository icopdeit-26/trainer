import { ASSIGNABLE, ROLES } from "@/lib/rbac";

export function RoleFields({ selected }: { selected: string[] }) {
  return <fieldset><legend className="label">Peran</legend><div className="grid gap-x-8 md:grid-cols-2">{ASSIGNABLE.map((c) => <label key={c} className="flex gap-3 border-b border-line py-3"><input type="checkbox" name="roles" value={c} defaultChecked={selected.includes(c)} className="mt-1" /><span><span className="font-semibold">{ROLES[c].name}</span><span className="block text-sm text-muted">{ROLES[c].description}</span></span></label>)}</div></fieldset>;
}
