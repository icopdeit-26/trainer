// Membuat dokumen yang harus selalu cocok dengan kode. CI gagal bila hasilnya berbeda dari yang tersimpan di repositori.
import { readFileSync, writeFileSync } from "node:fs";
import { is } from "drizzle-orm";
import { getTableConfig, PgTable } from "drizzle-orm/pg-core";
import * as schema from "@/db/schema";
import { DETERMINISTIC, USE_CASES } from "@/lib/ai/use-cases";
import { CV_KINDS, LIMITS, TITLES } from "@/lib/cv-content";
import { label } from "@/lib/labels";
import { openApi } from "@/lib/openapi";
import { CONFLICTING_ROLES, PERMISSIONS, ROLES, type RoleCode } from "@/lib/rbac";
import { CONSENT, INTEGRATIONS, NOTICE, PURPOSES, RETENTION, TAXONOMY, TEMPLATES, type Purpose } from "@/lib/reference-data";
import { SETTINGS } from "@/lib/settings";

const NOTE = "<!-- Dibuat oleh `npm run docs`. Jangan diubah langsung. -->";
const cell = (v: unknown) => String(v ?? "").replace(/\|/g, "\\|").replace(/\r?\n/g, "<br>");
const table = (head: string[], rows: unknown[][]) => `| ${head.join(" | ")} |\n|${head.map(() => "---|").join("")}\n${rows.map((r) => `| ${r.map(cell).join(" | ")} |`).join("\n")}`;
const save = (name: string, title: string, ...parts: string[]) => writeFileSync(`docs/generated/${name}.md`, `# ${title}\n\n${NOTE}\n\n${parts.join("\n\n").trim()}\n`);

// ERD dan kamus data
const tables = (Object.values(schema) as unknown[]).filter((t): t is PgTable => is(t, PgTable)).map((t) => getTableConfig(t));
const relations = new Set<string>();
for (const t of tables) for (const f of t.foreignKeys) { const r = f.reference(); relations.add(`  ${getTableConfig(r.foreignTable).name} ||--o{ ${t.name} : "${r.columns.map((c) => c.name).join(", ")}"`); }
save("basis-data", "ERD dan kamus data", `${tables.length} tabel. Row Level Security, pemicu, dan fungsi audit ada di \`drizzle/0001_security.sql\`.`, "## ERD", `\`\`\`mermaid\nerDiagram\n${[...relations].sort().join("\n")}\n\`\`\``, "## Kamus data",
  ...tables.map((t) => `### ${t.name}\n\n${table(["Kolom", "Tipe", "Wajib", "Keterangan"], t.columns.map((c) => { const fk = t.foreignKeys.find((f) => f.reference().columns.some((x) => x.name === c.name)); return [c.name, c.getSQLType(), c.notNull ? "Ya" : "Tidak", [c.primary && "Kunci utama", c.isUnique && "Unik", fk && `Merujuk ${getTableConfig(fk.reference().foreignTable).name}`].filter(Boolean).join(". ")]; }))}`));

// Peran
const roles = Object.entries(ROLES) as [RoleCode, (typeof ROLES)[RoleCode]][], staff = roles.filter(([, r]) => r.permissions.length);
save("peran-dan-izin", "Matriks peran dan izin", table(["Peran", "Cakupan", "Tugas"], roles.map(([, r]) => [r.name, r.scope === "staff" ? "Staf RTI Institute" : "Data miliknya sendiri", r.description])), "## Izin per peran", table(["Izin", ...staff.map(([, r]) => r.name)], Object.entries(PERMISSIONS).map(([k, d]) => [d, ...staff.map(([, r]) => ((r.permissions as string[]).includes(k) ? "✓" : ""))])),
  "## Peran yang tidak boleh dirangkap", table(["Peran", "Tidak boleh dirangkap dengan"], CONFLICTING_ROLES.map(([a, b]) => [ROLES[a].name, ROLES[b].name])), "Pemisahan tugas juga dijaga pemicu database. Pengaju tidak dapat menyetujui proposal, tarif, tagihan, penghapusan data, atau perubahan prompt miliknya sendiri, walau perannya mengizinkan.");

// API
type Op = { summary: string; parameters?: { name: string; in: string; required?: boolean; description?: string }[]; requestBody?: { content: Record<string, { schema: { properties?: Record<string, { type?: string }>; required?: string[] } }> } };
const api = openApi() as unknown as { paths: Record<string, Record<string, Op>> };
save("api", "API RTI-ATMS", "Spesifikasi OpenAPI 3.1 tersedia di `/api/v1/openapi.json`. Isinya hanya bentuk permintaan, tanpa data. Semua integrasi mati secara bawaan dan baru menjawab setelah `INTEGRATION_API_SECRET` diisi serta sakelarnya dinyalakan di halaman Integrasi.",
  "## Tanda tangan permintaan", "Setiap permintaan membawa `X-RTI-Timestamp` (detik Unix, berlaku 5 menit) dan `X-RTI-Signature` berisi `sha256=` diikuti HMAC-SHA256 atas `<timestamp>.<isi permintaan>`. Kiriman masuk juga membawa `Idempotency-Key`; kunci yang sama dengan isi yang sama tidak diproses dua kali, dan kunci yang sama dengan isi berbeda ditolak.",
  ...Object.entries(api.paths).sort().flatMap(([path, ops]) => Object.entries(ops).map(([verb, op]) => { const s = op.requestBody?.content["application/json"]?.schema; return `## ${verb.toUpperCase()} ${path}\n\n${op.summary}${s?.properties ? `\n\n${table(["Isi", "Tipe", "Wajib"], Object.entries(s.properties).map(([k, v]) => [k, v.type ?? "lihat OpenAPI", s.required?.includes(k) ? "Ya" : "Tidak"]))}` : ""}`; })),
  "## Alamat internal", table(["Alamat", "Kegunaan", "Penjagaan"], [["GET /api/health", "Proses hidup", "Publik, tanpa rincian"], ["GET /api/ready", "Database, migrasi, peran runtime, dan rahasia siap", "Publik, hanya ya atau tidak"], ["POST /api/internal/jobs", "Antrean email dan pemindaian harian", "Bearer CRON_SECRET"], ["POST /api/pendaftaran", "Form registrasi publik, diteruskan ke rtiinstitute.id", "Asal halaman, batas percobaan, idempotensi"], ["GET /api/files/[id]", "Berkas privat", "Sesi, izin, dan tautan bertanda tangan 10 menit"]]));

// Lingkungan
const envRows: string[][] = []; let note: string[] = [], group = "";
for (const l of readFileSync(".env.example", "utf8").split("\n")) { if (l.startsWith("# ─")) { group = l.replace(/[#─]/g, "").trim(); note = []; } else if (l.startsWith("#")) note.push(l.slice(2)); else if (/^[A-Z_]+=/.test(l)) { envRows.push([`\`${l.split("=")[0]}\``, group, /SECRET|KEY|PASSWORD|TOKEN|_URL$/.test(l.split("=")[0]!) && !/^APP_URL|INTAKE_URL/.test(l) ? "Ya" : "Tidak", note.join(" ")]); note = []; } else note = []; }
save("variabel-lingkungan", "Inventaris variabel lingkungan", "Nilai tidak pernah disimpan di repositori. Produksi diisi lewat hPanel, dan setiap lingkungan memakai rahasia yang berbeda.", table(["Variabel", "Bagian", "Rahasia", "Keterangan"], envRows), "## Pengaturan di dalam aplikasi", "Diubah oleh Super Admin di halaman Pengaturan dan tercatat di jejak audit.", table(["Kode", "Arti", "Nilai bawaan"], Object.entries(SETTINGS).map(([k, v]) => [`\`${k}\``, v.label, v.default || "(kosong)"])));

// Privasi
save("pemberitahuan-privasi", "Pemberitahuan privasi trainer", `Versi ${NOTICE.version}. Status: draf, wajib ditinjau Legal dan DPO sebelum diterbitkan dari halaman Privasi.`, "# Bahasa Indonesia", NOTICE.body, "# English", NOTICE.bodyEn);
const basis: Record<string, string> = { contract_basis: "Pelaksanaan perjanjian", consent: "Persetujuan", legal_obligation: "Kewajiban hukum", legitimate_interest: "Kepentingan yang sah" };
save("templat-persetujuan", "Templat persetujuan", "Setiap tujuan dicatat terpisah, lengkap dengan versi teks, waktu, cara, dan sidik perangkat. Persetujuan opsional tidak pernah tercentang lebih dulu, dan menolaknya tidak menghentikan onboarding.", ...(Object.keys(PURPOSES) as Purpose[]).map((p) => `## ${PURPOSES[p].title}\n\nDasar: ${basis[CONSENT[p][0]]}. ${PURPOSES[p].optional ? "Opsional." : "Bagian dari hubungan kerja sama."}\n\n> ${CONSENT[p][1]}\n\n> ${CONSENT[p][2]}`));
save("kebijakan-retensi", "Kebijakan retensi", "Usulan awal. Angka hari dan dasar hukumnya wajib divalidasi Legal, Finance, dan DPO. Pemindaian harian hanya memakai kebijakan yang sudah divalidasi dan sudah punya angka hari; selebihnya diabaikan.", table(["Kategori", "Dasar", "Masa simpan", "Tindakan", "Catatan"], RETENTION.map(([, c, b, d, m, n]) => [c, basis[b], d ? `${d} hari` : "Belum ditetapkan", m === "anonymize" ? "Dianonimkan" : "Ditinjau", n])), "Penghapusan selalu memerlukan pengusul dan penyetuju yang berbeda, berhenti bila ada legal hold, dan tidak menghapus catatan persetujuan, audit, serta dokumen keuangan yang wajib disimpan.");

// Komunikasi
save("templat-notifikasi", "Templat email dan WhatsApp", "WhatsApp dikirim manual oleh staf dari nomor resmi memakai teks ini. Sistem tidak memakai pustaka WhatsApp tidak resmi. Data honorarium, pajak, dan kesehatan tidak pernah ada di isi pesan.", ...TEMPLATES.map(([code, s, b, w, sEn, bEn, wEn]) => `## ${code}\n\n${table(["", "Indonesia", "English"], [["Subjek", s, sEn], ["Email", b, bEn], ["WhatsApp", w, wEn]])}`));

// Claude
save("registri-prompt", "Registri prompt Claude", "Versi 1 ikut rilis. Perubahan berikutnya disimpan sebagai versi baru di halaman Claude AI dan baru aktif setelah disetujui orang lain. Claude mati secara bawaan (`ai.enabled` = off).", table(["Kode", "Kegunaan", "Memuat data trainer", "Diperiksa terhadap sumber", "Model", "Batas token"], Object.entries(USE_CASES).map(([k, u]) => [`\`${k}\``, u.label, u.personal ? "Ya, perlu persetujuan" : "Tidak", u.grounded ? "Ya" : "Ditinjau manusia", u.model, u.maxTokens])), "## Dikerjakan tanpa AI", DETERMINISTIC.map((x) => `- ${x}`).join("\n"), "## Isi prompt", ...Object.entries(USE_CASES).map(([k, u]) => `### ${k}\n\n\`\`\`text\n${u.prompt}\n\`\`\``));

// CV dan taksonomi
save("templat-cv", "Templat CV", "Contoh PDF dan DOCX setiap templat dibuat dengan `npm run samples` dari data rekaan. Setiap jenis tersedia dalam bahasa Indonesia, Inggris, atau judul dwibahasa.", table(["Jenis", "Judul", "Kompetensi", "Pendidikan", "Sertifikasi", "Jabatan", "Pelatihan", "Proyek", "Publikasi", "Panjang uraian"], CV_KINDS.map((k) => { const l = LIMITS[k]; return [label(k), TITLES[k].filter((x, i, a) => a.indexOf(x) === i).join(" / "), l.competencies, l.education, l.certifications, l.employment, l.training, l.projects, l.publications, l.text || "Tanpa uraian"]; })), "Kontak pribadi, NIK, NPWP, rekening, tanggal lahir, alamat, dan honorarium tidak pernah masuk ke CV. Isinya diperiksa sekali lagi sebelum CV dikirim ke trainer.");
save("taksonomi", "Taksonomi kompetensi", table(["Kode", "Kompetensi", "English", "Kelompok"], TAXONOMY));
save("integrasi", "Register integrasi", table(["Sistem", "Arah", "Kegunaan", "Pemilik data", "Status"], INTEGRATIONS.map(([, n, d, x, o]) => [n, d === "both" ? "Dua arah" : "Masuk", x, o, "Mati (feature flag)"])));

// Keterlacakan
const EVIDENCE: Record<string, string> = { W: "tests/atms/workflow.test.ts", S: "tests/atms/security.test.ts", F: "tests/e2e/flow.spec.ts", P: "tests/e2e/pages.spec.ts", G: "tests/e2e/registrasi.spec.ts", R: "scripts/restore-drill.sh" };
const STATUS: Record<string, string> = { B: "Berfungsi", S: "Sebagian", X: "Belum" };
const rows = readFileSync("docs/kebutuhan.txt", "utf8").split("\n").filter((l) => l && !l.startsWith("#")).map((l) => l.split("|"));
const count = (s: string) => rows.filter((r) => r[2] === s).length;
save("matriks-keterlacakan", "Matriks keterlacakan kebutuhan", `${rows.length} kebutuhan: ${count("B")} berfungsi, ${count("S")} sebagian, ${count("X")} belum. "Berfungsi" berarti berjalan pada lingkungan uji dengan data rekaan, bukan berarti sudah dipakai di produksi.`, table(["Kode", "Kebutuhan", "Status", "Lokasi", "Bukti uji", "Yang belum ada"], rows.map(([c, n, s, w, e, g]) => [c, n, STATUS[s!], w!.split(", ").map((x) => `\`${x}\``).join(", "), e ? [...e].map((x) => EVIDENCE[x]).join("<br>") : "Belum diuji", g ?? ""])));
console.log(`${tables.length} tabel, ${rows.length} kebutuhan (${count("B")} berfungsi, ${count("S")} sebagian, ${count("X")} belum).`);
