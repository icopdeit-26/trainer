import { RESOURCES } from "./resources";
import type { Permission } from "./rbac";

export type NavGroup = { title: string; items: { href: string; label: string }[] };
const G = (title: string, items: [href: string, label: string, ...perms: Permission[]][]) => ({ title, items });
const data = (key: string): [string, string, Permission] => [`/app/data/${key}`, RESOURCES[key]!.title, RESOURCES[key]!.read];
const STAFF = () => [
  G("Trainer", [["/app/undangan", "Undangan", "invitations.read"], ["/app/trainer", "Direktori trainer", "trainers.read"], ["/app/evaluasi", "Evaluasi", "evaluations.read"], data("development"), data("competencies"), data("conflicts")]),
  G("Bisnis", [data("requirements"), ["/app/proposal", "Proposal", "proposals.read"], ["/app/penugasan", "Penugasan dan kalender", "assignments.read"]]),
  G("Kontrak dan keuangan", [data("contracts"), ["/app/nda", "NDA", "contracts.read"], data("fees"), ["/app/keuangan", "Tagihan dan pembayaran", "invoices.read"]]),
  G("Pengetahuan dan AI", [data("assets"), data("ip-rights"), ["/app/ai", "Claude AI", "ai.use", "ai.configure", "privacy.read"]]),
  G("Privasi dan keamanan", [["/app/privasi", "Kasus privasi", "privacy.read", "consents.read"], data("registers"), data("notices"), data("retention"), ["/app/insiden", "Insiden", "incidents.read"]]),
  G("Administrasi", [["/app/notifikasi", "Notifikasi", "notifications.read"], ["/app/integrasi", "Integrasi", "integrations.write", "audit.read"], ["/app/pengguna", "Pengguna dan peran", "users.write", "audit.read"], ["/app/audit", "Jejak audit", "audit.read"], ["/app/pengaturan", "Pengaturan dan kesiapan", "settings.write", "ai.configure", "audit.read", "privacy.read"]]),
];
export const staffNav = (perms: ReadonlySet<string>): NavGroup[] => STAFF().map((g) => ({ title: g.title, items: g.items.filter(([, , ...p]) => p.some((x) => perms.has(x))).map(([href, label]) => ({ href, label })) })).filter((g) => g.items.length);
export const TRAINER_NAV: NavGroup[] = [
  { title: "Profil", items: [{ href: "/portal/profil", label: "Profil profesional" }, { href: "/portal/cv", label: "CV saya" }, { href: "/portal/persetujuan", label: "Persetujuan" }] },
  { title: "Pekerjaan", items: [{ href: "/portal/proposal", label: "Partisipasi proposal" }, { href: "/portal/jadwal", label: "Ketersediaan" }, { href: "/portal/penugasan", label: "Penugasan" }, { href: "/portal/kontrak", label: "Kontrak" }, { href: "/portal/honorarium", label: "Honorarium" }] },
  { title: "Pengembangan", items: [{ href: "/portal/evaluasi", label: "Evaluasi" }, { href: "/portal/pengembangan", label: "Rencana pengembangan" }, { href: "/portal/materi", label: "Berbagi pengetahuan" }] },
  { title: "Akun", items: [{ href: "/portal/privasi", label: "Pusat privasi" }, { href: "/portal/akun", label: "Keamanan akun" }, { href: "/portal/bantuan", label: "Bantuan" }] },
];
