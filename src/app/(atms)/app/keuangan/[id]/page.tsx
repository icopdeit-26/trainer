import { notFound } from "next/navigation";
import { ActionForm, Submit } from "@/components/forms";
import { Badge, Facts, PageHead, Panel } from "@/components/ui";
import { asActor, can, requirePerm } from "@/lib/auth";
import { ADMIN_FIELDS, openAdministrative } from "@/lib/finance";
import { uuidOr404 } from "@/lib/http";
import { fmtDateTime } from "@/lib/labels";
import { verifyAdmin } from "../../actions";

export default async function AdministrativeData({ params }: { params: Promise<{ id: string }> }) {
  const a = await requirePerm("admin_data.read"), id = uuidOr404((await params).id), r = await asActor(a, (db) => openAdministrative(db, a, id));
  if (!r) notFound();
  return <><PageHead title={r.data.legalName ?? "Data pembayaran"} back={{ href: "/app/keuangan", label: "Tagihan dan pembayaran" }} intro={<Badge value={r.status} />}>{r.status !== "verified" && can(a, "admin_data.write") && <ActionForm action={verifyAdmin}><input type="hidden" name="id" value={id} /><Submit>Tandai terverifikasi</Submit></ActionForm>}</PageHead><Panel title="Data pembayaran dan pajak" note={`Diperbarui ${fmtDateTime(r.updatedAt)}. Pembukaan halaman ini tercatat.`}><Facts items={(Object.entries(ADMIN_FIELDS) as [keyof typeof ADMIN_FIELDS, string][]).map(([k, l]) => [l, r.data[k]])} /></Panel></>;
}
