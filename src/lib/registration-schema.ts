import { z } from "zod";
import { ACADEMIES } from "./academies.ts";
import { MAX_ACADEMIES, MAX_CERTIFICATES, MAX_EXPERIENCE, MIN_EXPERIENCE } from "./registration.ts";

/**
 * Pemeriksaan di server sebelum data diteruskan. Batasnya sama dengan TrainerRegistrationSchema di
 * repositori rtiinstitute, kecuali jumlah bidang yang di sini dibatasi tiga.
 */
const line = (label: string, min: number, max: number) =>
  z.string().trim().min(min, `${label} minimal ${min} karakter`).max(max, `${label} maksimal ${max} karakter`);

export const RegistrationSchema = z.object({
  name: line("Nama dan gelar", 3, 120),
  headline: line("Peran dan pengalaman", 10, 140),
  academyCodes: z.array(z.enum(ACADEMIES.map(({ code }) => code) as [string, ...string[]])).min(1, "Pilih minimal satu bidang").max(MAX_ACADEMIES, "Pilih paling banyak tiga bidang"),
  experience: z.array(line("Pengalaman", 10, 240)).min(MIN_EXPERIENCE, "Isi minimal dua pengalaman").max(MAX_EXPERIENCE, "Paling banyak empat pengalaman"),
  credentials: z.array(line("Sertifikat", 3, 160)).max(MAX_CERTIFICATES, `Sertifikat maksimal ${MAX_CERTIFICATES}`),
  email: z.string().trim().toLowerCase().max(254).email("Format email tidak valid"),
  whatsapp: z.string().trim().regex(/^\+?[\d\s()-]{9,20}$/, "Nomor WhatsApp tidak valid"),
  city: line("Kota tempat tinggal", 2, 80),
  deliveryModes: z.array(z.enum(["INHOUSE", "ONLINE", "HYBRID"])).min(1, "Pilih minimal satu cara mengajar"),
  linkedinUrl: z.string().trim().max(200)
    .refine((value) => !value || /^https:\/\/([a-z]{2,3}\.)?linkedin\.com\/in\/[^\s/?#]+\/?$/i.test(value), "Alamat LinkedIn tidak valid"),
  note: z.string().trim().max(1000, "Topik terlalu panjang. Kurangi isi Topik lain."),
  statementConsent: z.literal(true, { error: "Centang pernyataan kebenaran data" }),
  dataConsent: z.literal(true, { error: "Centang persetujuan pemrosesan data pribadi" }),
  publicationConsent: z.boolean(),
}).strict();
