import { fmtDate } from "./labels";

/** Isi CV adalah potret data terstruktur. Setiap butir membawa ref ke sumbernya, jadi tidak ada klaim tanpa asal. */
export type CvItem = { ref: string; title: string; sub?: string; when?: string; text?: string; verified: boolean };
export type CvContent = {
  name: string; titles: string; headline: string; summary: string; photo: boolean; base: string; competencies: { ref: string; name: string; level: number | null; verified: boolean }[]; industries: string[]; languages: string[]; services: string[];
  education: CvItem[]; certifications: CvItem[]; employment: CvItem[]; training: CvItem[]; projects: CvItem[]; publications: CvItem[]; focus?: { client: string; theme: string };
};
export const CV_KINDS = ["executive_profile", "standard", "detailed", "consultant_profile", "sme_profile", "proposal"] as const;
export type CvKind = (typeof CV_KINDS)[number];
export type CvLanguage = "id" | "en" | "bilingual";
type Limits = { competencies: number; education: number; certifications: number; employment: number; training: number; projects: number; publications: number; text: number };
export const LIMITS: Record<CvKind, Limits> = {
  executive_profile: { competencies: 8, education: 2, certifications: 4, employment: 3, training: 4, projects: 0, publications: 0, text: 0 }, standard: { competencies: 12, education: 4, certifications: 10, employment: 6, training: 12, projects: 5, publications: 5, text: 320 }, detailed: { competencies: 40, education: 10, certifications: 40, employment: 30, training: 80, projects: 40, publications: 40, text: 900 },
  proposal: { competencies: 10, education: 4, certifications: 8, employment: 5, training: 10, projects: 5, publications: 0, text: 320 }, consultant_profile: { competencies: 12, education: 3, certifications: 8, employment: 6, training: 0, projects: 12, publications: 3, text: 500 }, sme_profile: { competencies: 12, education: 4, certifications: 10, employment: 5, training: 6, projects: 4, publications: 20, text: 320 },
};
type W = Record<"summary" | "competencies" | "education" | "certifications" | "employment" | "training" | "projects" | "publications" | "industries" | "languages" | "services" | "version" | "updated" | "continued" | "footer", string>;
const ID: W = { summary: "Ringkasan", competencies: "Kompetensi inti", education: "Pendidikan", certifications: "Sertifikasi profesional", employment: "Pengalaman profesional", training: "Pengalaman pelatihan", projects: "Proyek dan konsultasi", publications: "Publikasi dan penghargaan", industries: "Industri", languages: "Bahasa", services: "Layanan", version: "Versi", updated: "Diperbarui", continued: "lanjutan", footer: "Dokumen ini dibagikan untuk tujuan yang disetujui pemilik profil. Dilarang menggandakan tanpa izin RTI Institute." };
const EN: W = { summary: "Profile", competencies: "Core competencies", education: "Education", certifications: "Professional certifications", employment: "Professional experience", training: "Training experience", projects: "Projects and consulting", publications: "Publications and awards", industries: "Industries", languages: "Languages", services: "Services", version: "Version", updated: "Updated", continued: "continued", footer: "This document is shared for a purpose approved by the profile owner. Do not reproduce without permission from RTI Institute." };
export const words = (l: CvLanguage): W => (l === "en" ? EN : l === "id" ? ID : (Object.fromEntries((Object.keys(ID) as (keyof W)[]).map((k) => [k, ID[k] === EN[k] || k === "footer" ? ID[k] : `${ID[k]} / ${EN[k]}`])) as W));
export const TITLES: Record<CvKind, [string, string]> = { executive_profile: ["Profil Trainer Eksekutif", "Executive Trainer Profile"], standard: ["Curriculum Vitae", "Curriculum Vitae"], detailed: ["Curriculum Vitae Lengkap", "Detailed Curriculum Vitae"], proposal: ["Profil Trainer", "Trainer Profile"], consultant_profile: ["Profil Konsultan", "Consultant Profile"], sme_profile: ["Profil Subject Matter Expert", "Subject Matter Expert Profile"] };
export type CvMeta = { cvNo: string; kind: CvKind; language: CvLanguage; updated: string | Date; draft: boolean };
export const cvDate = (m: CvMeta) => fmtDate(m.updated, m.language === "en" ? "en-GB" : "id-ID");
/** Urutan bagian mengikuti tujuan CV. Dipakai bersama oleh pratinjau, PDF, dan DOCX supaya ketiganya sama. */
export function sections(c: CvContent, m: CvMeta): { title: string; items: CvItem[] }[] {
  const w = words(m.language), all = { employment: { title: w.employment, items: c.employment }, training: { title: w.training, items: c.training }, projects: { title: w.projects, items: c.projects }, publications: { title: w.publications, items: c.publications }, certifications: { title: w.certifications, items: c.certifications }, education: { title: w.education, items: c.education } };
  const order: (keyof typeof all)[] = m.kind === "consultant_profile" ? ["projects", "employment", "publications", "certifications", "education", "training"] : m.kind === "sme_profile" ? ["publications", "employment", "projects", "training", "certifications", "education"] : m.kind === "proposal" ? ["training", "employment", "projects", "publications", "certifications", "education"] : ["employment", "training", "projects", "publications", "certifications", "education"];
  return order.map((k) => all[k]).filter((s) => s.items.length > 0);
}
