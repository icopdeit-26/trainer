import { ActionForm, Submit } from "@/components/forms";
import { RoleFields } from "@/components/role-fields";
import { Field, PageHead } from "@/components/ui";
import { requirePerm } from "@/lib/auth";
import { newUser } from "../../actions";

export default async function NewUser() {
  await requirePerm("users.write");
  return <><PageHead title="Tambah staf" back={{ href: "/app/pengguna", label: "Pengguna dan peran" }} intro="Akun trainer hanya dibuat lewat undangan. Staf membuat kata sandi sendiri dan wajib mengaktifkan verifikasi dua langkah." /><ActionForm action={newUser} className="grid gap-6"><div className="grid gap-5 md:grid-cols-2"><Field label="Nama" name="name" required /><Field label="Email kerja" name="email" type="email" required /></div><RoleFields selected={[]} /><div><Submit>Kirim undangan akun</Submit></div></ActionForm></>;
}
