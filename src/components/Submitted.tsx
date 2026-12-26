"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import emblem from "@/app/rti-emblem.png";

export function Submitted({ number, salutation, name }: { number: string; salutation: string; name: string }) {
  const heading = useRef<HTMLHeadingElement>(null);
  const [copied, setCopied] = useState(false);
  useEffect(() => heading.current?.focus({ preventScroll: true }), []);

  async function copy() {
    try {
      await navigator.clipboard.writeText(number);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="submitted">
      <div className="banner">
        <div className="narrow">
          <Image src={emblem} alt="RTI Institute" className="emblem emblem-tile" priority />
          <h1 ref={heading} tabIndex={-1}>Pendaftaran Anda sudah kami terima</h1>
          <p>Terima kasih, {salutation} {name.split(",")[0]}. Tim RTI Institute menghubungi Anda lewat email atau WhatsApp yang Anda isi.</p>
        </div>
      </div>
      <main className="narrow form-body">
        <section className="box number-box">
          <h2>Nomor pendaftaran</h2>
          <p className="number">{number}</p>
          <p className="hint">Simpan nomor ini untuk menanyakan status, memperbaiki data, atau menarik persetujuan.</p>
          <button type="button" className="outline-button" onClick={copy}><span aria-live="polite">{copied ? "Nomor tersalin" : "Salin nomor"}</span></button>
        </section>
        <section aria-labelledby="next-title">
          <h2 id="next-title">Tahap berikutnya</h2>
          <ol className="timeline">
            <li data-state="done"><strong>Pendaftaran terkirim</strong></li>
            <li data-state="now" aria-current="step"><strong>Berkas diperiksa</strong><span>Tim kami mencocokkan pengalaman dan sertifikat Anda dengan syarat bidang yang dipilih.</span></li>
            <li><strong>Bincang dengan tim kurikulum</strong></li>
            <li><strong>Keputusan</strong></li>
          </ol>
        </section>
        <p><a href={`https://wa.me/6287883336017?text=${encodeURIComponent(`Halo RTI Institute, saya ingin bertanya tentang pendaftaran associate trainer nomor ${number}.`)}`}>Tanya lewat WhatsApp</a></p>
      </main>
    </div>
  );
}
