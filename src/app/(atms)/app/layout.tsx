import { Shell } from "@/components/shell";
import { requireActor } from "@/lib/auth";
import { staffNav } from "@/lib/nav";

export default async function StaffLayout({ children }: { children: React.ReactNode }) {
  const a = await requireActor("staff");
  return <Shell groups={staffNav(a.perms)} home={{ href: "/app", label: "Dasbor" }} name={a.name} role={a.roles.map((r) => r.name).join(", ")} account="/app/akun">{children}</Shell>;
}
