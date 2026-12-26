"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import emblem from "@/app/rti-emblem.png";
import { clearDraft, loadDraft, saveDraft, submissionKey } from "@/lib/draft-storage";
import { buildRegistration, checkStep, emptyDraft, firstIncompleteStep, LAST_STEP, STEPS, type Consents, type Draft, type FieldErrors } from "@/lib/registration";
import { DocumentsStep, ExperienceStep, PersonalStep, ReviewStep, SkillsStep, type CvState } from "./steps";
import { Submitted } from "./Submitted";

const INTRO = [
  "Semua wajib diisi, kecuali yang bertanda opsional.",
  "Cukup ketuk pilihan yang sesuai.",
  "Tulis yang paling penting saja, dua sampai empat pengalaman.",
  "Belum lengkap juga tidak apa-apa. Lewati yang belum Anda miliki.",
  "Pastikan semuanya sudah benar sebelum dikirim.",
];
const NO_CONSENT: Consents = { statementConsent: false, dataConsent: false, publicationConsent: false };
const hashFor = (step: number) => `#langkah-${step}`;
const stepFromHash = () => Number(/^#langkah-([1-5])$/.exec(window.location.hash)?.[1] ?? 0);

export function RegistrationForm() {
  const [ready, setReady] = useState(false);
  const [draft, setDraft] = useState<Draft>(emptyDraft);
  const [step, setStep] = useState(1);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [consents, setConsents] = useState(NO_CONSENT);
  const [cv, setCv] = useState<CvState>({ file: null, previousName: "", error: "" });
  const [saved, setSaved] = useState(true);
  const [online, setOnline] = useState(true);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState("");
  const [done, setDone] = useState<{ number: string; salutation: string; name: string } | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const draftRef = useRef(draft);
  const moved = useRef(false);

  useEffect(() => { draftRef.current = draft; }, [draft]);

  useEffect(() => {
    const stored = loadDraft();
    if (stored) {
      setDraft(stored.draft);
      setCv({ file: null, previousName: stored.cvName, error: "" });
      const target = Math.min(stored.step, firstIncompleteStep(stored.draft));
      setStep(target);
      window.history.replaceState(null, "", hashFor(target));
    }
    setReady(true);

    const show = (next: number) => { moved.current = true; setErrors({}); setFailure(""); setStep(next); };
    // Tombol Kembali di ponsel berpindah langkah, bukan keluar dari form.
    const onBack = () => show(Math.min(stepFromHash() || 1, firstIncompleteStep(draftRef.current)));
    const onConnection = () => setOnline(navigator.onLine);
    onConnection();
    window.addEventListener("popstate", onBack);
    window.addEventListener("online", onConnection);
    window.addEventListener("offline", onConnection);
    return () => {
      window.removeEventListener("popstate", onBack);
      window.removeEventListener("online", onConnection);
      window.removeEventListener("offline", onConnection);
    };
  }, []);

  useEffect(() => {
    if (ready && !done) setSaved(saveDraft({ draft, step, cvName: cv.file?.name ?? cv.previousName }));
  }, [ready, done, draft, step, cv]);

  useEffect(() => {
    if (!moved.current) return;
    moved.current = false;
    window.scrollTo({ top: 0 });
    heading.current?.focus({ preventScroll: true });
  }, [step]);

  const go = useCallback((next: number) => {
    moved.current = true;
    setErrors({});
    setFailure("");
    setStep(next);
    window.history.pushState(null, "", hashFor(next));
  }, []);

  function update(change: Partial<Draft>) {
    setDraft((current) => ({ ...current, ...change }));
    // Pesan kesalahan hilang begitu isiannya diperbaiki, tidak menunggu tombol Lanjut.
    if (Object.keys(errors).length) {
      const remaining = checkStep({ ...draft, ...change }, step);
      setErrors((current) => Object.fromEntries(Object.entries(current).flatMap(([key]) => (remaining[key] ? [[key, remaining[key]]] : []))));
    }
  }

  function next() {
    const found = checkStep(draft, step);
    if (!Object.keys(found).length) return go(step + 1);
    setErrors(found);
    requestAnimationFrame(() => {
      const target = document.querySelector<HTMLElement>('[aria-invalid="true"], [data-invalid="true"]');
      target?.focus({ preventScroll: true });
      target?.scrollIntoView({ block: "center" });
    });
  }

  async function submit() {
    if (busy) return;
    const incomplete = firstIncompleteStep(draft);
    if (incomplete < LAST_STEP) {
      go(incomplete);
      setErrors(checkStep(draft, incomplete));
      return;
    }
    setBusy(true);
    setFailure("");
    try {
      const data = JSON.stringify(buildRegistration(draft, consents));
      const body = new FormData();
      body.set("data", data);
      if (cv.file) body.set("cv", cv.file);
      const key = submissionKey(`${data}|${cv.file?.name}|${cv.file?.size}|${cv.file?.lastModified}`);
      const response = await fetch("/api/pendaftaran", { method: "POST", headers: { "Idempotency-Key": key }, body });
      const result = await response.json().catch(() => ({})) as { registrationNumber?: string; error?: string };
      if (!response.ok || !result.registrationNumber) {
        setFailure(result.error || "Pendaftaran belum terkirim. Isian Anda masih aman, silakan coba lagi.");
        return;
      }
      setDone({ number: result.registrationNumber, salutation: draft.salutation, name: draft.name });
      clearDraft();
      window.scrollTo({ top: 0 });
    } catch {
      setFailure("Koneksi terputus sebelum terkirim. Isian Anda masih aman, silakan coba lagi.");
    } finally {
      setBusy(false);
    }
  }

  function reset() {
    if (!window.confirm("Hapus semua isian dari perangkat ini?")) return;
    clearDraft();
    setDraft(emptyDraft());
    setCv({ file: null, previousName: "", error: "" });
    setConsents(NO_CONSENT);
    go(1);
  }

  if (done) return <Submitted {...done} />;

  const allowed = consents.statementConsent && consents.dataConsent;
  return (
    <div className="form-page">
      <header className="form-header">
        <div className="narrow">
          <div className="form-header-top">
            <Image src={emblem} alt="RTI Institute" className="emblem" priority />
            <Link href="/">Simpan dan keluar</Link>
          </div>
          <div className="form-header-status">
            <strong>Langkah {step} dari {LAST_STEP}</strong>
            <span className={saved ? "ok" : "warn"}>{saved ? "Isian tersimpan otomatis" : "Isian tidak tersimpan otomatis"}</span>
          </div>
          <div className="progress" aria-hidden="true">{STEPS.map((name, index) => <span key={name} data-done={index < step || undefined} />)}</div>
        </div>
      </header>

      {!online && (
        <div role="status" className="offline"><div className="narrow"><strong>Internet Anda terputus.</strong> Lanjutkan mengisi seperti biasa. Kirim setelah tersambung lagi.</div></div>
      )}

      {/* noValidate: pesan kesalahan ditulis sendiri supaya jelas dan berbahasa Indonesia. */}
      <form noValidate aria-busy={!ready} onSubmit={(event) => { event.preventDefault(); if (step < LAST_STEP) next(); else if (allowed) void submit(); }}>
        <main className="narrow form-body">
          <div>
            <h1 ref={heading} tabIndex={-1}>{STEPS[step - 1]}</h1>
            <p className="lead">{INTRO[step - 1]}</p>
          </div>
          {step === 1 && <PersonalStep draft={draft} errors={errors} update={update} />}
          {step === 2 && <SkillsStep draft={draft} errors={errors} update={update} />}
          {step === 3 && <ExperienceStep draft={draft} errors={errors} update={update} />}
          {step === 4 && <DocumentsStep draft={draft} errors={errors} update={update} cv={cv} onCv={(file, error = "") => setCv({ file, previousName: "", error })} />}
          {step === 5 && <ReviewStep draft={draft} cv={cv} consents={consents} onConsent={(change) => setConsents((current) => ({ ...current, ...change }))} onEdit={go} />}
          <p className="form-help">
            Butuh bantuan? WhatsApp <a href="https://wa.me/6287883336017">0878 8333 6017</a>
            <button type="button" className="text-button" onClick={reset}>Hapus semua isian</button>
          </p>
        </main>
        <div className="actions">
          <div className="narrow">
            {failure && <p role="alert" className="field-error">{failure}</p>}
            {step === LAST_STEP && !allowed && <p id="consent-needed" className="hint">Centang dua persetujuan wajib untuk mengirim.</p>}
            <div className="actions-row">
              {step > 1 && <button type="button" className="outline-button" onClick={() => go(step - 1)} disabled={busy}>Kembali</button>}
              {step < LAST_STEP
                ? <button type="submit" className="primary-button">Lanjut ke {step === 4 ? "Periksa" : STEPS[step]}</button>
                : <button type="submit" className="primary-button" disabled={!allowed || busy} aria-describedby={allowed ? undefined : "consent-needed"}>{busy ? "Mengirim…" : "Kirim pendaftaran"}</button>}
            </div>
          </div>
        </div>
      </form>
    </div>
  );
}
