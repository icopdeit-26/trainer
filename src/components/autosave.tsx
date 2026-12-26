"use client";
import { useEffect, useRef, useState } from "react";
import { autosave } from "@/app/(atms)/portal/actions";

/** Menyimpan 1,5 detik setelah pengetikan berhenti, dan sekali lagi saat halaman ditinggalkan ke latar belakang. */
export function Autosave({ step }: { step: string }) {
  const mark = useRef<HTMLParagraphElement>(null), [note, setNote] = useState("Isian tersimpan otomatis.");
  useEffect(() => {
    const form = mark.current?.closest("form"); if (!form) return;
    let timer: ReturnType<typeof setTimeout> | undefined, dirty = false;
    const save = async () => { if (!dirty) return; dirty = false; const data = new FormData(form); for (const [k, v] of [...data.entries()]) if (v instanceof File) data.delete(k); const r = await autosave(step, data); setNote(r ? `Tersimpan otomatis pukul ${new Date().toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" })}. Profil terisi ${r.percent}%.` : "Belum tersimpan. Periksa koneksi, lalu tekan Simpan."); };
    const onInput = () => { dirty = true; clearTimeout(timer); timer = setTimeout(save, 1500); }, onHide = () => { if (document.visibilityState === "hidden") void save(); };
    form.addEventListener("input", onInput); document.addEventListener("visibilitychange", onHide);
    return () => { clearTimeout(timer); form.removeEventListener("input", onInput); document.removeEventListener("visibilitychange", onHide); };
  }, [step]);
  return <p ref={mark} role="status" className="self-center text-sm text-muted">{note}</p>;
}
