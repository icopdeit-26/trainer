import { ActionForm, Submit } from "@/components/forms";
import { Badge, Field, PageHead, Panel, Table } from "@/components/ui";
import { asActor, can, requirePerm } from "@/lib/auth";
import { gates } from "@/lib/gates";
import { getSettings, SETTINGS, type SettingKey } from "@/lib/settings";
import { saveSettings } from "../actions";

const BLOCKS = { undangan: "Pengiriman undangan", ai: "Claude AI", rilis: "Rilis produksi" };
export default async function Settings() {
  const a = await requirePerm("settings.write", "ai.configure", "audit.read", "privacy.read"), d = await asActor(a, async (db) => ({ g: (await gates(db)).map((x) => ({ ...x, id: x.code })), cfg: await getSettings(db) })), write = can(a, "settings.write"), groups = [...new Set(Object.values(SETTINGS).map((s) => s.group))].filter((g) => g !== "Claude AI");
  return <><PageHead title="Pengaturan dan kesiapan" />
    <Panel title="Gerbang kesiapan" note="Dihitung dari keadaan nyata sistem. Tidak ada yang dapat dicentang manual." flush><Table rows={d.g} empty="" columns={[{ head: "Syarat", cell: (r) => r.label }, { head: "Membuka", cell: (r) => BLOCKS[r.blocks] }, { head: "Penanggung jawab", cell: (r) => r.owner }, { head: "Keadaan", cell: (r) => (r.ok ? <Badge value="fulfilled" /> : <span className="badge text-bad">Belum terpenuhi</span>) }]} /></Panel>
    {groups.map((g) => <Panel key={g} title={g}><ActionForm action={saveSettings} className="grid gap-5 md:grid-cols-2" label={g}>{(Object.entries(SETTINGS) as [SettingKey, (typeof SETTINGS)[SettingKey]][]).filter(([, s]) => s.group === g).map(([k, s]) => <Field key={k} label={s.label} name={k} defaultValue={d.cfg[k]} readOnly={!write} />)}{write && <div className="md:col-span-2"><Submit className="btn btn-line">Simpan</Submit></div>}</ActionForm></Panel>)}</>;
}
