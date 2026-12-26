import type { Metadata } from "next";
import Image from "next/image";
import { connection } from "next/server";
import { AcademyPicker } from "@/components/AcademyPicker";
import { StartButton } from "@/components/StartButton";
import { getIntakeConfig } from "@/lib/intake";
import { configProblems } from "@/lib/setup";
import emblem from "@/app/rti-emblem.png";

/** Dibaca saat permintaan datang, supaya pendaftaran bisa dibuka lewat environment variables tanpa build ulang. */
async function isOpen() {
  await connection();
  return getIntakeConfig() !== null;
}

export async function generateMetadata(): Promise<Metadata> {
  return { alternates: { canonical: "/" }, robots: { index: await isOpen(), follow: true } };
}

const STEPS = [
  ["Data diri", "Nama, kontak, dan kota"],
  ["Keahlian", "Bidang, topik, dan cara mengajar"],
  ["Pengalaman", "Pekerjaan dan riwayat mengajar"],
  ["Dokumen", "Sertifikat dan CV"],
  ["Periksa dan kirim", "Tinjau, setujui, selesai"],
];

export default async function HomePage() {
  const open = await isOpen();
  const start = (gold: boolean) => open
    ? <StartButton gold={gold} />
    : <p className={gold ? "closed closed-dark" : "closed"}><strong>Pendaftaran segera dibuka.</strong> Pertanyaan bisa lewat WhatsApp <a href="https://wa.me/6287883336017">0878 8333 6017</a>.</p>;

  return (
    <>
      <header className="site-header">
        <div className="wide">
          <Image src={emblem} alt="" className="emblem" priority />
          <p><strong>RTI Institute</strong><span>Associate Trainer</span></p>
          {/* Baru tampil setelah RTI-ATMS dikonfigurasi. Memakai <a> karena halaman tujuannya punya layout sendiri. */}
          {configProblems().length === 0 && <a className="site-login" href="/trainer">Masuk trainer</a>}
        </div>
      </header>
      <main>
        <section className="hero">
          <div className="wide hero-grid">
            <div className="hero-copy">
              <h1>Ajarkan pengalaman perbankan Anda bersama RTI Institute</h1>
              <p>Daftar sebagai associate trainer. Isi data satu kali, lalu tim kami mencocokkan keahlian Anda dengan pelatihan yang dibutuhkan bank.</p>
              {start(true)}
            </div>
            <div className="hero-steps">
              <h2>Lima langkah pengisian</h2>
              <ol>{STEPS.map(([title, text], index) => <li key={title}><span aria-hidden="true">{index + 1}</span><p><strong>{title}</strong>{text}</p></li>)}</ol>
            </div>
          </div>
        </section>

        <section className="wide section">
          <h2>Siapkan ini sebelum mulai</h2>
          <div className="columns ruled">
            <div><h3>Riwayat jabatan</h3><p>Dua sampai empat pengalaman yang paling relevan, beserta tahunnya.</p></div>
            <div><h3>Sertifikat keahlian</h3><p>Nama, penerbit, dan masa berlakunya. Buktinya kami periksa saat seleksi.</p></div>
            <div><h3>CV, bila ada</h3><p>PDF, paling besar 3 MB.</p></div>
          </div>
          <p className="aside-note">NPWP dan nomor rekening tidak diperlukan. Jangan mencantumkannya di form atau di CV.</p>
        </section>

        <section className="wide section">
          <div>
            <h2>Bidang mana yang paling Anda kuasai?</h2>
            <p className="lead">Pilih satu untuk melihat pengalaman yang kami cari.</p>
          </div>
          <AcademyPicker />
        </section>

        <section className="wide section">
          <h2>Setelah Anda mengirim</h2>
          <ol className="columns plain">
            <li><h3>1. Berkas diperiksa</h3><p>Tim kami mencocokkan pengalaman dan sertifikat dengan syarat bidang yang Anda pilih.</p></li>
            <li><h3>2. Bincang dengan tim kurikulum</h3><p>Kami membahas topik, gaya mengajar, dan contoh kasus dari pengalaman Anda.</p></li>
            <li><h3>3. Keputusan</h3><p>Bila diterima, Anda dihubungi saat ada penugasan yang sesuai. Jadwal dan honor disepakati per penugasan.</p></li>
          </ol>
        </section>

        <section className="wide section last">
          <div className="box promise">
            <div>
              <h2>Identitas Anda tidak dibagikan tanpa izin</h2>
              <p>Profil Anda hanya tampil di situs dan dalam penawaran bila Anda mengizinkannya. Email, nomor telepon, kota, dan CV tidak ditampilkan. Izin itu bisa ditarik kapan saja, seperti dijelaskan di <a href="https://rtiinstitute.id/privasi#associate-trainer">kebijakan privasi</a>.</p>
            </div>
            {start(false)}
          </div>
        </section>
      </main>
      <footer className="site-footer">
        <div className="wide">
          <p><a href="https://rtiinstitute.id">RTI Institute</a>, Riset Teknologi Indonesia</p>
          <p>Butuh bantuan? WhatsApp <a href="https://wa.me/6287883336017">0878 8333 6017</a></p>
        </div>
      </footer>
    </>
  );
}
