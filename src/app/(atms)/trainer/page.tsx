import Link from "next/link";
import { asSystem } from "@/db/client";
import { PublicFooter } from "@/components/public-shell";
import { Brand } from "@/components/ui";
import { getSetting } from "@/lib/settings";

const STEPS: [string, string][] = [["Terima undangan", "Pendaftar yang lolos seleksi menerima undangan pribadi lewat email."], ["Lengkapi profil", "Isi bertahap dari ponsel, tablet, atau laptop. Isian tersimpan otomatis."], ["Setujui CV Anda", "Tidak ada CV yang dibagikan kepada klien sebelum Anda memeriksa dan menyetujuinya."]];
export default async function Landing() {
  const wa = await asSystem((db) => getSetting(db, "org.contact_whatsapp"));
  return (
    <div className="bg-white">
      <div className="relative grid lg:min-h-[44rem] lg:grid-cols-[minmax(0,1fr)_minmax(0,1.02fr)]">
        <div className="flex flex-col px-5 pt-5 pb-12 sm:px-10 lg:pb-16">
          <Brand />
          <div className="my-auto max-w-xl pt-14 lg:pt-6">
            <h1 className="text-[2.7rem] leading-[1.06] sm:text-[3.6rem]">Empowering Expertise. Creating Impact.</h1>
            <p className="mt-6 max-w-lg text-lg text-muted">Bergabung bersama jaringan profesional RTI Institute untuk mengembangkan kompetensi, berbagi pengetahuan, dan memberikan dampak nyata bagi organisasi.</p>
            <div className="mt-9 flex flex-wrap gap-3"><Link href="/undangan" className="btn btn-primary">Activate Invitation</Link><Link href="/masuk" className="btn btn-line">Trainer Login</Link></div>
            <a href={`https://wa.me/${wa}`} rel="noreferrer" className="mt-5 inline-block py-2 font-semibold text-ember underline">Contact RTI Institute</a>
            <p className="mt-3 text-muted">Belum pernah mendaftar? <a className="font-semibold text-royal underline" href="/">Lihat form registrasi</a>.</p>
          </div>
        </div>
        <div className="relative order-first lg:order-none">
          <div className="landing-photo h-full w-full" role="img" aria-label="Trainer memimpin sesi pelatihan di ruang rapat dengan pemandangan kota" />
          <div aria-hidden className="hex absolute -bottom-7 left-[8%] hidden h-40 w-[8.66rem] bg-gold lg:block" /><div aria-hidden className="hex absolute bottom-16 left-[2%] hidden h-20 w-[4.33rem] bg-amber lg:block" />
        </div>
      </div>
      <section className="bg-wash px-5 py-16 sm:px-10 lg:py-20"><div className="grid max-w-7xl gap-10 lg:grid-cols-[18rem_1fr]"><h2 className="text-3xl">Cara bergabung</h2><ol className="grid gap-8 md:grid-cols-3">{STEPS.map(([t, d], i) => <li key={t}><span aria-hidden className="hex mb-4 grid h-11 w-[2.4rem] place-items-center bg-navy font-serif text-lg text-white">{i + 1}</span><h3 className="text-xl">{t}</h3><p className="mt-1.5 text-muted">{d}</p></li>)}</ol></div></section>
      <PublicFooter />
    </div>
  );
}
