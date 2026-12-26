import { Shell } from "@/components/shell";
import { requireTrainer } from "@/lib/auth";
import { TRAINER_NAV } from "@/lib/nav";

export default async function PortalLayout({ children }: { children: React.ReactNode }) {
  const a = await requireTrainer();
  return <Shell groups={TRAINER_NAV} home={{ href: "/portal", label: "Beranda" }} name={a.name} role="Associate Trainer" account="/portal/akun">{children}</Shell>;
}
