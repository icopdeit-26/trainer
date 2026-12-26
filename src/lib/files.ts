import "server-only";
import { connect } from "node:net";
import { eq } from "drizzle-orm";
import { randomUUID } from "node:crypto";
import { unzipSync } from "fflate";
import type { Db } from "@/db/client";
import { files } from "@/db/schema";
import { seal, sha256, signLink, unseal } from "./crypto";
import { UserError } from "./errors";

const KINDS: [string, (b: Buffer) => boolean, string][] = [
  ["application/pdf", (b) => b.subarray(0, 5).toString() === "%PDF-", "pdf"], ["image/png", (b) => b.subarray(0, 8).equals(Buffer.from("89504e470d0a1a0a", "hex")), "png"],
  ["image/jpeg", (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff, "jpg|jpeg"], ["application/zip", (b) => b.subarray(0, 4).equals(Buffer.from("504b0304", "hex")), "docx|pptx|xlsx"],
];
export type FileClass = "professional" | "photo" | "cv" | "confidential" | "proposal" | "contract" | "invoice" | "knowledge";
const MAX = 8 * 1024 * 1024;

/** Pemeriksaan isi yang selalu berjalan: makro Office, skrip dan peluncur pada PDF, serta bom zip. */
export function staticThreat(mime: string, content: Buffer): string | null {
  if (mime === "application/pdf") {
    const text = content.toString("latin1");
    if (/\/(JavaScript|JS|Launch|EmbeddedFile|RichMedia)\b/.test(text)) return "PDF memuat skrip atau berkas tertanam.";
  }
  if (mime === "application/zip") {
    let total = 0, bad: string | null = null;
    try {
      unzipSync(content, { filter: (f) => { total += f.originalSize; if (/vbaProject\.bin|\.(exe|dll|js|vbs|bat|ps1|scr)$/i.test(f.name)) bad = "Berkas memuat makro atau program."; return false; } });
    } catch { return "Berkas rusak atau tidak dapat dibaca."; }
    if (total > 200 * 1024 * 1024) return "Ukuran berkas setelah dibuka tidak wajar.";
    return bad;
  }
  return null;
}
/** Protokol INSTREAM milik clamd. CLAMD_ADDRESS berisi host:port layanan pemindai di jaringan privat. */
export function clamScan(content: Buffer, address = process.env.CLAMD_ADDRESS): Promise<"clean" | "infected" | "unavailable"> {
  if (!address) return Promise.resolve("unavailable");
  const [host, port] = address.split(":");
  return new Promise((resolve) => {
    let reply = "";
    const socket = connect({ host: host!, port: Number(port ?? 3310) });
    const end = (r: "clean" | "infected" | "unavailable") => { socket.destroy(); resolve(r); };
    socket.setTimeout(15_000, () => end("unavailable"));
    socket.on("error", () => end("unavailable"));
    socket.on("connect", () => {
      socket.write("zINSTREAM\0");
      for (let i = 0; i < content.length; i += 65536) { const part = content.subarray(i, i + 65536), size = Buffer.alloc(4); size.writeUInt32BE(part.length); socket.write(size); socket.write(part); }
      socket.write(Buffer.alloc(4));
    });
    socket.on("data", (d) => { reply += d.toString(); });
    socket.on("close", () => resolve(/OK\0?$/.test(reply.trim()) ? "clean" : /FOUND/.test(reply) ? "infected" : "unavailable"));
  });
}
const aad = (id: string) => `file:${id}`;
/** Menyimpan dokumen buatan sistem atau unggahan yang sudah diperiksa, terenkripsi. */
export async function putFile(db: Db, f: { name: string; mime: string; content: Buffer; classification: FileClass; trainerId?: string | null; createdBy?: string | null; scan?: string; detail?: string }) {
  const id = randomUUID();
  await db.insert(files).values({ id, name: f.name.replace(/[^\p{L}\p{N}._ -]/gu, "-").slice(-120), mime: f.mime, size: f.content.length, sha256: sha256(f.content), content: seal(f.content, aad(id)), classification: f.classification, trainerId: f.trainerId ?? null, scanStatus: f.scan ?? "generated", scanDetail: f.detail, createdBy: f.createdBy ?? null });
  return { id, sha256: sha256(f.content) };
}
/** Jenis berkas ditentukan dari isi, bukan dari nama atau tipe yang dikirim peramban. */
export async function storeUpload(db: Db, who: { userId: string }, file: File, classification: FileClass, trainerId: string | null, imagesOnly = false) {
  if (file.size > MAX) throw new UserError("Ukuran berkas maksimal 8 MB.");
  const content = Buffer.from(await file.arrayBuffer());
  const kind = KINDS.find(([, test]) => test(content)), ext = file.name.split(".").at(-1)?.toLowerCase() ?? "";
  if (!kind || !kind[2].split("|").includes(ext) || (imagesOnly && !kind[0].startsWith("image/"))) throw new UserError(imagesOnly ? "Foto harus berupa PNG atau JPG." : "Jenis berkas tidak didukung atau isinya tidak sesuai dengan namanya. Pakai PDF, DOCX, PPTX, XLSX, PNG, atau JPG.");
  const threat = staticThreat(kind[0], content);
  if (threat) throw new UserError(`Berkas ditolak. ${threat}`);
  const scan = await clamScan(content);
  if (scan === "infected") throw new UserError("Berkas ditolak karena terdeteksi mengandung malware.");
  return (await putFile(db, { name: file.name, mime: kind[0], content, classification, trainerId, createdBy: who.userId, scan: scan === "clean" ? "clean" : "static_only", detail: scan === "clean" ? "ClamAV dan pemeriksaan isi" : "Pemeriksaan isi; pemindai antivirus belum terhubung" })).id;
}
export async function readFile(db: Db, id: string) {
  const [row] = await db.select().from(files).where(eq(files.id, id));
  return row ? { ...row, content: unseal(row.content, aad(id)) } : null;
}
export const fileLink = (id: string, userId: string, minutes = 10) => { const exp = Math.floor(Date.now() / 60_000 + minutes); return `/api/files/${id}?exp=${exp}&sig=${signLink(id, userId, exp)}`; };
