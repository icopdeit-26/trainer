import { redirect } from "next/navigation";
import { asActor, requireTrainer } from "@/lib/auth";
import { completeness } from "@/lib/onboarding";

export default async function ProfileStart() {
  const a = await requireTrainer(), c = await asActor(a, (db) => completeness(db, a.trainerId));
  redirect(`/portal/profil/${c.missing.find((m) => m.required)?.step ?? "pribadi"}`);
}
