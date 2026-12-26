import Image from "next/image";
import logo from "./rti-logo.png";

export default function HomePage() {
  return (
    <main className="page">
      <Image className="logo" src={logo} alt="RTI Institute" priority sizes="240px" />
      <h1>Segera hadir</h1>
      <p>Halaman trainer RTI Institute sedang kami siapkan.</p>
      <a className="link" href="https://rtiinstitute.id">
        Kunjungi rtiinstitute.id
      </a>
    </main>
  );
}
