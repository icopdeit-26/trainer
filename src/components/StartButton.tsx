"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { loadDraft } from "@/lib/draft-storage";
import { STEPS } from "@/lib/registration";

/** Mengajak melanjutkan bila perangkat ini masih menyimpan isian yang belum dikirim. */
export function StartButton({ gold = false }: { gold?: boolean }) {
  const [step, setStep] = useState(0);
  useEffect(() => {
    const saved = loadDraft();
    if (saved && (saved.step > 1 || saved.draft.name.trim())) setStep(saved.step);
  }, []);
  return (
    <div className="start">
      <Link href="/daftar" className={gold ? "primary-button gold" : "primary-button"}>{step ? "Lanjutkan pendaftaran" : "Mulai registrasi"}</Link>
      {step > 0 && <p>Isian Anda tersimpan sampai {STEPS[step - 1]}.</p>}
    </div>
  );
}
