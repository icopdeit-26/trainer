import { and, eq, isNull } from "drizzle-orm";
import { notFound } from "next/navigation";
import { ActionForm, ConfirmAction, Submit } from "@/components/forms";
import { RoleFields } from "@/components/role-fields";
import { Badge, Facts, PageHead, Panel } from "@/components/ui";
import { userRoles, users } from "@/db/schema";
import { asActor, requirePerm } from "@/lib/auth";
import { uuidOr404 } from "@/lib/http";
import { fmtDateTime } from "@/lib/labels";
import { editUser } from "../../actions";

export default async function UserDetail({ params }: { params: Promise<{ id: string }> }) {
  const a = await requirePerm("users.write"), id = uuidOr404((await params).id), d = await asActor(a, async (db) => ({ u: (await db.select().from(users).where(and(eq(users.id, id), isNull(users.deletedAt))))[0], roles: (await db.select({ c: userRoles.roleCode }).from(userRoles).where(eq(userRoles.userId, id))).map((r) => r.c) }));
  if (!d.u) notFound();
  const u = d.u, self = u.id === a.userId;
  return <><PageHead title={u.name} back={{ href: "/app/pengguna", label: "Pengguna dan peran" }} intro={<Badge value={u.status} />}>{!self && <>{u.status === "invited" && <ActionForm action={editUser}><input type="hidden" name="id" value={id} /><input type="hidden" name="op" value="invite" /><Submit className="btn btn-line btn-sm">Kirim ulang tautan</Submit></ActionForm>}<ActionForm action={editUser}><input type="hidden" name="id" value={id} /><input type="hidden" name="op" value="review" /><Submit className="btn btn-line btn-sm">Catat tinjauan akses</Submit></ActionForm>{u.mfaEnabledAt && <ConfirmAction action={editUser} fields={{ id, op: "reset_mfa" }} trigger="Atur ulang dua langkah" title="Atur ulang verifikasi dua langkah" text="Pastikan identitas pemilik akun lewat jalur lain lebih dulu." reason="Cara memastikan identitas" confirm="Atur ulang" />}{u.status !== "invited" && <ConfirmAction action={editUser} fields={{ id, op: u.status === "disabled" ? "enable" : "disable" }} trigger={u.status === "disabled" ? "Aktifkan" : "Nonaktifkan"} className="btn btn-bad btn-sm" title="Ubah akses" text={u.status === "disabled" ? "Pemilik akun dapat masuk kembali." : "Semua sesi langsung berakhir."} reason="Alasan" confirm="Simpan" />}</>}</PageHead>
    <Panel title="Akun"><Facts items={[["Email", u.email], ["Verifikasi dua langkah", u.mfaEnabledAt ? `Aktif sejak ${fmtDateTime(u.mfaEnabledAt)}` : "Belum aktif"], ["Terakhir masuk", fmtDateTime(u.lastLoginAt)], ["Tinjauan akses", fmtDateTime(u.accessReviewedAt)]]} /></Panel>
    {self ? <p className="notice">Akun Anda sendiri harus diubah oleh administrator lain.</p> : u.trainerId ? <p className="notice">Akun trainer. Perannya tidak dapat diubah.</p> : <Panel title="Peran" note="Perubahan peran mengakhiri sesi pengguna ini."><ActionForm action={editUser} className="grid gap-5"><input type="hidden" name="id" value={id} /><input type="hidden" name="op" value="roles" /><RoleFields selected={d.roles} /><div><Submit>Simpan peran</Submit></div></ActionForm></Panel>}</>;
}
