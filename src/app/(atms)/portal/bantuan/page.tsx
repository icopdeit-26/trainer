import Link from "next/link";
import { PageHead, Panel } from "@/components/ui";
import { asActor, requireTrainer } from "@/lib/auth";
import { getSettings } from "@/lib/settings";

const QA: [string, React.ReactNode][] = [
  ["Siapa yang dapat melihat CV saya?", "Petugas RTI Institute yang menyusun proposal. Klien baru menerimanya setelah Anda menyetujui versi CV untuk proposal itu."],
  ["Pengalaman saya terikat NDA. Apa yang harus saya isi?", "Centang pilihan NDA dan isi nama samaran. Nama aslinya hanya dilihat petugas verifikasi dan tidak masuk CV."],
  ["Mengapa verifikasi saya kembali ke belum diverifikasi?", "Karena datanya Anda ubah. Petugas perlu memeriksa ulang isi yang baru."],
  ["Kapan saya mengisi rekening dan NPWP?", "Setelah Anda memiliki kontrak atau menerima penugasan. Sebelum itu kolomnya tertutup."],
  ["Apa yang terjadi bila saya menolak AI?", "Tidak ada konsekuensi. CV dan ringkasan disusun manual oleh Anda atau tim kami."],
];
export default async function Help() {
  const a = await requireTrainer(), cfg = await asActor(a, getSettings);
  return <><PageHead title="Bantuan" /><Panel title="Pertanyaan yang sering diajukan">{QA.map(([q, x]) => <details key={q} className="border-b border-line py-3 last:border-0"><summary className="min-h-11 py-2 font-semibold">{q}</summary><p className="pb-2 text-muted">{x}</p></details>)}</Panel><Panel title="Hubungi kami"><p><a className="font-semibold text-royal underline" rel="noreferrer" href={`https://wa.me/${cfg["org.contact_whatsapp"]}`}>WhatsApp RTI Institute</a>. Untuk urusan data pribadi, gunakan <Link className="font-semibold text-royal underline" href="/portal/privasi">Pusat privasi</Link>{cfg["org.privacy_contact"] ? ` atau hubungi ${cfg["org.privacy_contact"]}` : ""}. Jangan mengirim kata sandi, kode verifikasi, atau nomor rekening lewat pesan.</p></Panel></>;
}
