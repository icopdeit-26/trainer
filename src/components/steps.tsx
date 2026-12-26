"use client";

import { useRef } from "react";
import { ACADEMIES, academyByCode } from "@/lib/academies";
import {
  activeTopics, certificateLine, DELIVERY_MODES, emptyCertificate, emptyPosition, emptyTeaching, experienceCount, JOBS, LEVELS, MAX_ACADEMIES,
  MAX_CERTIFICATES, MAX_CV_BYTES, MAX_EXPERIENCE, MONTHS, positionLine, teachingLine, type Consents, type DeliveryMode, type Draft, type FieldErrors,
} from "@/lib/registration";
import { CheckRow, Chip, FieldError, Group, RadioCards, SplitChoice, TextField } from "./fields";

export interface StepProps {
  draft: Draft;
  errors: FieldErrors;
  update: (change: Partial<Draft>) => void;
}

const toggle = <T,>(list: T[], item: T) => (list.includes(item) ? list.filter((entry) => entry !== item) : [...list, item]);
const replaceAt = <T,>(list: T[], index: number, change: Partial<T>) => list.map((item, position) => (position === index ? { ...item, ...change } : item));
const removeAt = <T,>(list: T[], index: number) => list.filter((_, position) => position !== index);
const onlyDigits = (value: string, max: number) => value.replace(/\D/g, "").slice(0, max);

export function PersonalStep({ draft, errors, update }: StepProps) {
  return (
    <>
      <Group id="salutation" legend="Sapaan" error={errors.salutation}>
        <SplitChoice name="salutation" value={draft.salutation} options={[{ value: "Bapak", label: "Bapak" }, { value: "Ibu", label: "Ibu" }]} onValue={(salutation) => update({ salutation })} />
      </Group>
      <TextField id="name" label="Nama lengkap dan gelar" autoComplete="name" maxLength={120} value={draft.name} onValue={(name) => update({ name })} error={errors.name} />
      <TextField id="email" label="Alamat email" type="email" inputMode="email" autoComplete="email" maxLength={254} value={draft.email} onValue={(email) => update({ email })} error={errors.email} hint="Pakai email yang sering Anda buka. Kabar seleksi kami kirim ke sini." />
      <TextField id="whatsapp" label="Nomor WhatsApp" type="tel" inputMode="tel" autoComplete="tel" maxLength={20} value={draft.whatsapp} onValue={(whatsapp) => update({ whatsapp })} error={errors.whatsapp} />
      <TextField id="city" label="Kota tempat tinggal" autoComplete="address-level2" maxLength={80} value={draft.city} onValue={(city) => update({ city })} error={errors.city} hint="Kami pakai untuk memperkirakan perjalanan ke lokasi pelatihan." />
      <Group id="job" legend="Pekerjaan saat ini" error={errors.job}>
        <RadioCards name="job" value={draft.job} options={(Object.keys(JOBS) as Array<keyof typeof JOBS>).map((value) => ({ value, label: JOBS[value] }))} onValue={(job) => update({ job })} />
      </Group>
      {draft.job === "employed" && (
        <div className="panel">
          <Group id="needsPermission" legend="Perlu izin kantor untuk mengajar?" error={errors.needsPermission}>
            <SplitChoice name="needsPermission" value={draft.needsPermission} options={[{ value: "ya", label: "Ya" }, { value: "tidak", label: "Tidak" }]} onValue={(needsPermission) => update({ needsPermission })} />
          </Group>
          {draft.needsPermission === "ya" && <p>Izinnya boleh menyusul. Lanjutkan saja pendaftarannya sekarang.</p>}
        </div>
      )}
      <TextField id="linkedinUrl" label="Tautan LinkedIn" optional inputMode="url" autoCapitalize="none" spellCheck={false} placeholder="linkedin.com/in/nama-anda" maxLength={180} value={draft.linkedinUrl} onValue={(linkedinUrl) => update({ linkedinUrl })} error={errors.linkedinUrl} />
    </>
  );
}

export function SkillsStep({ draft, errors, update }: StepProps) {
  const full = draft.academies.length >= MAX_ACADEMIES;
  return (
    <>
      <Group id="academies" large legend="Bidang utama, paling banyak tiga" aside={<span aria-live="polite">{draft.academies.length} dari {MAX_ACADEMIES} dipilih</span>} error={errors.academies}>
        <div className="chips">
          {ACADEMIES.map(({ code, short }) => {
            const pressed = draft.academies.includes(code);
            return <Chip key={code} pressed={pressed} disabled={full && !pressed} onPress={() => update({ academies: toggle(draft.academies, code) })}>{short}</Chip>;
          })}
        </div>
      </Group>
      {draft.academies.length > 0 && (
        <Group id="topics" large legend="Topik yang siap Anda ajarkan" error={errors.topics}>
          {draft.academies.map((code) => {
            const academy = academyByCode(code)!;
            return (
              <div key={code} className="box">
                <h3>{academy.full}</h3>
                <div className="chips chips-tight">
                  {academy.topics.map((topic) => (
                    <Chip key={topic} soft pressed={draft.topics.includes(topic)} onPress={() => update({ topics: toggle(draft.topics, topic) })}>{topic}</Chip>
                  ))}
                </div>
              </div>
            );
          })}
          <TextField id="otherTopics" label="Topik lain" optional maxLength={150} placeholder="Contoh: audit teknologi" value={draft.otherTopics} onValue={(otherTopics) => update({ otherTopics })} />
        </Group>
      )}
      <Group id="levels" large legend="Peserta yang cocok untuk Anda" error={errors.levels}>
        <div className="cards">
          {LEVELS.map(({ name, audience }) => (
            <CheckRow key={name} boxed checked={draft.levels.includes(name)} onChecked={() => update({ levels: toggle(draft.levels, name) })}>
              <strong>{name}</strong><span className="sub">{audience}</span>
            </CheckRow>
          ))}
        </div>
      </Group>
      <Group id="modes" large legend="Cara mengajar yang Anda bisa" error={errors.modes}>
        <div className="chips">
          {(Object.keys(DELIVERY_MODES) as DeliveryMode[]).map((mode) => (
            <Chip key={mode} pressed={draft.modes.includes(mode)} onPress={() => update({ modes: toggle(draft.modes, mode) })}>{DELIVERY_MODES[mode]}</Chip>
          ))}
        </div>
      </Group>
    </>
  );
}

export function ExperienceStep({ draft, errors, update }: StepProps) {
  const years = Number(draft.years || 0);
  const required = draft.academies.map((code) => academyByCode(code)!).filter(({ minYears }) => minYears);
  const canAdd = experienceCount(draft) < MAX_EXPERIENCE;
  const short = draft.years !== "" && required.some(({ minYears }) => years < minYears!);
  return (
    <>
      <div className="stack">
        <div className="field">
          <label htmlFor="years" className="legend-large">Lama bekerja di perbankan</label>
          <div className="stepper">
            <button type="button" aria-label="Kurangi satu tahun" onClick={() => update({ years: String(Math.max(0, years - 1)) })}>−</button>
            <div className="stepper-value">
              <input id="years" inputMode="numeric" value={draft.years} onChange={(event) => update({ years: onlyDigits(event.target.value, 2) })} aria-invalid={errors.years ? true : undefined} aria-describedby={errors.years ? "years-error" : "years-unit"} aria-required />
              <span id="years-unit">tahun</span>
            </div>
            <button type="button" aria-label="Tambah satu tahun" onClick={() => update({ years: String(Math.min(60, years + 1)) })}>+</button>
          </div>
          <FieldError id="years" message={errors.years} />
        </div>
        {required.length > 0 && (
          <div className="box requirement" aria-live="polite">
            <p className="hint">Syarat minimal bidang yang Anda pilih</p>
            {required.map(({ code, short: name, minYears }) => (
              <p key={code} className="requirement-row">
                <span>{name}, {minYears} tahun</span>
                {draft.years !== "" && <strong className={years >= minYears! ? "ok" : "warn"}>{years >= minYears! ? "Terpenuhi" : "Belum terpenuhi"}</strong>}
              </p>
            ))}
          </div>
        )}
        {short && <p className="notice">Anda tetap boleh mendaftar. Tim kami akan menilai pengalaman Anda secara keseluruhan.</p>}
      </div>

      <section className="stack" aria-labelledby="positions-title">
        <div>
          <h2 id="positions-title">Jabatan yang paling relevan</h2>
          <p className="hint">Tulis nama tempat bekerja hanya bila institusinya mengizinkan.</p>
        </div>
        {draft.positions.map((item, index) => {
          const id = `position-${index}`;
          const set = (change: Partial<typeof item>) => update({ positions: replaceAt(draft.positions, index, change) });
          return (
            <div key={index} className="box form-box" role="group" aria-label={`Jabatan ${index + 1}`}>
              <TextField id={`${id}-role`} label="Jabatan" maxLength={100} placeholder="Contoh: Kepala Divisi Audit Intern" value={item.role} onValue={(role) => set({ role })} error={errors[`${id}-role`]} />
              <TextField id={`${id}-institution`} label="Tempat bekerja" optional maxLength={80} placeholder="Contoh: bank umum nasional" value={item.institution} onValue={(institution) => set({ institution })} />
              <div className="pair">
                <TextField id={`${id}-from`} label="Dari tahun" inputMode="numeric" placeholder="2015" value={item.from} onValue={(value) => set({ from: onlyDigits(value, 4) })} error={errors[`${id}-from`]} />
                {item.current
                  ? <div className="field"><span className="label">Sampai tahun</span><span className="input input-static">Sekarang</span></div>
                  : <TextField id={`${id}-to`} label="Sampai tahun" inputMode="numeric" placeholder="2022" value={item.to} onValue={(value) => set({ to: onlyDigits(value, 4) })} error={errors[`${id}-to`]} />}
              </div>
              <CheckRow checked={item.current} onChecked={(current) => set({ current })}>Masih saya jabat sekarang</CheckRow>
              {index > 0 && <button type="button" className="text-button remove" onClick={() => update({ positions: removeAt(draft.positions, index) })}>Hapus jabatan ini</button>}
            </div>
          );
        })}
        {canAdd && <button type="button" className="add" onClick={() => update({ positions: [...draft.positions, emptyPosition()] })}>Tambah jabatan</button>}
      </section>

      <section className="stack" aria-labelledby="teachings-title">
        <h2 id="teachings-title">Riwayat mengajar</h2>
        <CheckRow boxed checked={draft.neverTaught} onChecked={(neverTaught) => update({ neverTaught })}>Saya belum pernah mengajar</CheckRow>
        {!draft.neverTaught && draft.teachings.map((item, index) => {
          const id = `teaching-${index}`;
          const set = (change: Partial<typeof item>) => update({ teachings: replaceAt(draft.teachings, index, change) });
          return (
            <div key={index} className="box form-box" role="group" aria-label={`Riwayat mengajar ${index + 1}`}>
              <TextField id={`${id}-topic`} label="Topik" maxLength={100} placeholder="Contoh: audit intern berbasis risiko" value={item.topic} onValue={(topic) => set({ topic })} error={errors[`${id}-topic`]} />
              <div className="pair pair-wide pair-stack">
                <TextField id={`${id}-organizer`} label="Penyelenggara" optional maxLength={80} value={item.organizer} onValue={(organizer) => set({ organizer })} />
                <TextField id={`${id}-year`} label="Tahun" inputMode="numeric" placeholder="2025" value={item.year} onValue={(value) => set({ year: onlyDigits(value, 4) })} error={errors[`${id}-year`]} />
              </div>
              {index > 0 && <button type="button" className="text-button remove" onClick={() => update({ teachings: removeAt(draft.teachings, index) })}>Hapus riwayat ini</button>}
            </div>
          );
        })}
        {!draft.neverTaught && canAdd && <button type="button" className="add" onClick={() => update({ teachings: [...draft.teachings, emptyTeaching()] })}>Tambah riwayat mengajar</button>}
        <div id="experience" tabIndex={-1} data-invalid={errors.experience ? true : undefined}><FieldError id="experience" message={errors.experience} /></div>
      </section>
    </>
  );
}

export interface CvState { file: File | null; previousName: string; error: string }

export function DocumentsStep({ draft, errors, update, cv, onCv }: StepProps & { cv: CvState; onCv: (file: File | null, error?: string) => void }) {
  const picker = useRef<HTMLInputElement>(null);
  const hints = draft.academies.map((code) => academyByCode(code)!).filter(({ certificates }) => certificates);
  const thisYear = new Date().getFullYear();

  function choose(file: File | undefined) {
    if (!file) return;
    if (!/\.pdf$/i.test(file.name) && file.type !== "application/pdf") return onCv(null, "CV harus berupa PDF. Di Word, pilih Simpan sebagai lalu PDF.");
    if (file.size > MAX_CV_BYTES) return onCv(null, `Ukurannya ${(file.size / 1024 / 1024).toLocaleString("id-ID", { maximumFractionDigits: 1 })} MB, batasnya 3 MB. Simpan ulang dengan ukuran lebih kecil, atau lanjutkan tanpa CV.`);
    onCv(file);
  }

  return (
    <>
      <section className="stack" aria-labelledby="certificates-title">
        <div>
          <h2 id="certificates-title">Sertifikat yang masih berlaku</h2>
          {hints.map(({ code, short, certificates }) => <p key={code} className="hint">Untuk {short}: {certificates}.</p>)}
          <p className="hint">Cukup tulis namanya. Buktinya kami periksa saat seleksi.</p>
        </div>
        {draft.certificates.map((item, index) => {
          const id = `certificate-${index}`;
          const set = (change: Partial<typeof item>) => update({ certificates: replaceAt(draft.certificates, index, change) });
          const expiry = errors[`${id}-expiry`];
          return (
            <div key={index} className="box form-box" role="group" aria-label={`Sertifikat ${index + 1}`}>
              <TextField id={`${id}-name`} label="Nama sertifikat" maxLength={80} placeholder="Contoh: Qualified Internal Auditor (QIA)" value={item.name} onValue={(name) => set({ name })} error={errors[`${id}-name`]} />
              <TextField id={`${id}-issuer`} label="Penerbit" optional maxLength={45} value={item.issuer} onValue={(issuer) => set({ issuer })} />
              <Group id={`${id}-expiry`} legend="Berlaku sampai" error={expiry}>
                {!item.lifetime && (
                  <div className="pair pair-wide">
                    <select className="input" aria-label="Bulan" value={item.month} onChange={(event) => set({ month: event.target.value })}>
                      <option value="">Bulan</option>
                      {MONTHS.map((month, position) => <option key={month} value={String(position + 1)}>{month}</option>)}
                    </select>
                    <select className="input" aria-label="Tahun" value={item.year} onChange={(event) => set({ year: event.target.value })}>
                      <option value="">Tahun</option>
                      {Array.from({ length: 11 }, (_, offset) => String(thisYear + offset)).map((year) => <option key={year}>{year}</option>)}
                    </select>
                  </div>
                )}
                <CheckRow checked={item.lifetime} onChecked={(lifetime) => set({ lifetime })}>Berlaku seumur hidup</CheckRow>
              </Group>
              <button type="button" className="text-button remove" onClick={() => update({ certificates: removeAt(draft.certificates, index) })}>Hapus sertifikat ini</button>
            </div>
          );
        })}
        {draft.certificates.length < MAX_CERTIFICATES && (
          <button type="button" className="add" onClick={() => update({ certificates: [...draft.certificates, emptyCertificate()] })}>
            {draft.certificates.length ? "Tambah sertifikat lain" : "Tambah sertifikat"}
          </button>
        )}
      </section>

      <section className="stack" aria-labelledby="cv-title">
        <div>
          <h2 id="cv-title">CV <span className="optional">(opsional)</span></h2>
          <p className="hint">PDF, paling besar 3 MB. Jangan sertakan nomor KTP, NPWP, rekening, atau data keluarga.</p>
        </div>
        {cv.file ? (
          <div className="box file-row">
            <svg aria-hidden="true" width="36" height="44" viewBox="0 0 36 44"><path d="M4 1h19l12 12v26a4 4 0 0 1-4 4H5a4 4 0 0 1-4-4V4a3 3 0 0 1 3-3z" fill="#E3EAF4" stroke="#1B4B8A" strokeWidth="1.6" /><path d="M9 25l6 6 12-13" fill="none" stroke="#0F766E" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" /></svg>
            <p><strong>{cv.file.name}</strong><span className="sub ok">Siap dikirim</span></p>
            <button type="button" className="text-button" onClick={() => onCv(null)}>Hapus</button>
          </div>
        ) : (
          <>
            {cv.previousName && !cv.error && <p className="notice">Pilih lagi {cv.previousName}. Berkas tidak ikut tersimpan saat halaman ditutup.</p>}
            <button type="button" className="outline-button" onClick={() => picker.current?.click()}>Pilih CV</button>
          </>
        )}
        <input ref={picker} type="file" accept="application/pdf,.pdf" className="visually-hidden" tabIndex={-1} aria-label="Pilih berkas CV" onChange={(event) => { choose(event.target.files?.[0]); event.target.value = ""; }} />
        {cv.error && <p role="alert" className="field-error">{cv.error}</p>}
      </section>
    </>
  );
}

function SummaryRow({ title, onEdit, children }: { title: string; onEdit: () => void; children: React.ReactNode }) {
  return (
    <section className="summary-row">
      <div><h2>{title}</h2>{children}</div>
      <button type="button" className="text-button" aria-label={`Ubah ${title.toLowerCase()}`} onClick={onEdit}>Ubah</button>
    </section>
  );
}

export function ReviewStep({ draft, cv, consents, onConsent, onEdit }: { draft: Draft; cv: CvState; consents: Consents; onConsent: (change: Partial<Consents>) => void; onEdit: (step: number) => void }) {
  const topics = [...activeTopics(draft).flatMap(({ topics: list }) => list), draft.otherTopics.trim()].filter(Boolean);
  const modes = (Object.keys(DELIVERY_MODES) as DeliveryMode[]).filter((mode) => draft.modes.includes(mode)).map((mode) => DELIVERY_MODES[mode]);
  return (
    <>
      <div className="box summary">
        <SummaryRow title="Data diri" onEdit={() => onEdit(1)}>
          <p>{draft.salutation} {draft.name}</p><p>{draft.email}</p><p>{draft.whatsapp}</p><p>{draft.city}</p>
        </SummaryRow>
        <SummaryRow title="Keahlian" onEdit={() => onEdit(2)}>
          <p>{draft.academies.map((code) => academyByCode(code)!.short).join(", ")}</p>
          <p>{topics.join(", ")}</p>
          <p>Peserta {LEVELS.map(({ name }) => name).filter((name) => draft.levels.includes(name)).join(", ")}</p>
          <p>{modes.join(", ")}</p>
        </SummaryRow>
        <SummaryRow title="Pengalaman" onEdit={() => onEdit(3)}>
          <p>{Number(draft.years)} tahun di perbankan</p>
          {draft.positions.map((item, index) => <p key={index}>{positionLine(item)}</p>)}
          {!draft.neverTaught && draft.teachings.map((item, index) => <p key={index}>{teachingLine(item)}</p>)}
        </SummaryRow>
        <SummaryRow title="Dokumen" onEdit={() => onEdit(4)}>
          {draft.certificates.length ? draft.certificates.map((item, index) => <p key={index}>{certificateLine(item)}</p>) : <p>Tanpa sertifikat</p>}
          <p>{cv.file ? cv.file.name : "Tanpa CV"}</p>
        </SummaryRow>
      </div>
      <section className="stack" aria-labelledby="consent-title">
        <h2 id="consent-title">Persetujuan</h2>
        <CheckRow id="statementConsent" checked={consents.statementConsent} onChecked={(statementConsent) => onConsent({ statementConsent })}>
          Data ini benar. Pengalaman yang saya cantumkan tidak membuka rahasia bank atau institusi tempat saya pernah bekerja. <strong className="must">Wajib</strong>
        </CheckRow>
        <CheckRow id="dataConsent" checked={consents.dataConsent} onChecked={(dataConsent) => onConsent({ dataConsent })}>
          Saya menyetujui RTI Institute memproses data ini untuk seleksi, penugasan, dan pembayaran honor trainer, termasuk di sistem internal RTICORE, sesuai <a href="https://rtiinstitute.id/privasi#associate-trainer" target="_blank" rel="noopener">kebijakan privasi</a>. <strong className="must">Wajib</strong>
        </CheckRow>
        <CheckRow id="publicationConsent" checked={consents.publicationConsent} onChecked={(publicationConsent) => onConsent({ publicationConsent })}>
          Saya mengizinkan nama, peran, bidang, pengalaman, dan sertifikasi saya tampil di rtiinstitute.id dan dalam penawaran RTI Institute setelah saya diterima. Email, nomor telepon, kota, dan CV tidak ditampilkan. <span className="optional">Tidak wajib dan tidak memengaruhi seleksi.</span>
        </CheckRow>
      </section>
    </>
  );
}
