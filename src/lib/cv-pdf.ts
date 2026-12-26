import "server-only";
import { readFileSync } from "node:fs";
import path from "node:path";
import PDFDocument from "pdfkit";
import { cvDate, sections, TITLES, words, type CvContent, type CvMeta } from "./cv-content";

export type Doc = PDFKit.PDFDocument;
const asset = (p: string) => path.join(process.cwd(), "assets", p);
export const INK = "#131f2e", NAVY = "#10243a", GOLD = "#e9b525", ORANGE = "#f28c18", SLATE = "#56637a", LINE = "#dcd6c9", IVORY = "#faf8f4";
const W = 595.28, H = 841.89, L = 48, R = 48, TOP = 54, BOTTOM = H - 58;

export function newDocument(title: string, author = "RTI Institute"): { doc: Doc; done: Promise<Buffer> } {
  const doc = new PDFDocument({ size: "A4", margin: 0, autoFirstPage: false, bufferPages: true, lang: "id", info: { Title: title, Author: author, Creator: "RTI-ATMS" } });
  for (const [n, f] of [["sans", "PlusJakartaSans-Regular.ttf"], ["bold", "PlusJakartaSans-SemiBold.ttf"], ["serif", "Fraunces-SemiBold.ttf"]] as const) doc.registerFont(n, asset(`fonts/${f}`));
  const parts: Buffer[] = [];
  const done = new Promise<Buffer>((ok, bad) => { doc.on("data", (b: Buffer) => parts.push(b)); doc.on("end", () => ok(Buffer.concat(parts))); doc.on("error", bad); });
  return { doc, done };
}
const hex = (doc: Doc, cx: number, cy: number, r: number) => { for (let i = 0; i < 6; i++) { const a = (Math.PI / 180) * (60 * i - 90), x = cx + r * Math.cos(a), y = cy + r * Math.sin(a); if (i) doc.lineTo(x, y); else doc.moveTo(x, y); } return doc.closePath(); };
export const logo = (doc: Doc, x: number, y: number, h: number) => doc.image(readFileSync(asset("brand/rti-logo.png")), x, y, { height: h });
/** pdfkit menambah halaman sendiri bila teks melewati batas; margin nol dan tinggi eksplisit mencegahnya. */
export const put = (doc: Doc, s: string, x: number, y: number, o: PDFKit.Mixins.TextOptions = {}) => { doc.text(s, x, y, { lineGap: 2, ...o }); return doc.y; };
const tall = (doc: Doc, font: string, size: number, s: string, width: number, lineGap = 2) => doc.font(font).fontSize(size).heightOfString(s, { width, lineGap });

export function drawCv(doc: Doc, c: CvContent, m: CvMeta, photo: Buffer | null) {
  const w = words(m.language), one = m.kind === "executive_profile", side = 158, gap = 26, main = W - L - R - side - gap, x2 = L + main + gap;
  const [tid, ten] = TITLES[m.kind], heading = m.language === "en" ? ten : m.language === "id" || tid === ten ? tid : `${tid} / ${ten}`;
  const first = doc.bufferedPageRange().count;
  const page = () => { doc.addPage({ size: "A4", margin: 0 }); doc.save(); hex(doc, W - 26, 18, 74).lineWidth(9).strokeOpacity(0.16).stroke(GOLD); hex(doc, W - 26, 18, 48).lineWidth(3).strokeOpacity(0.2).stroke(ORANGE); doc.restore(); };
  page();
  logo(doc, L - 10, 30, 62);
  doc.font("bold").fontSize(8.5).fillColor(SLATE); put(doc, heading, L + 100, 54, { width: 300 });
  if (c.focus) { doc.font("sans").fontSize(8.5).fillColor(SLATE); put(doc, `${c.focus.theme} · ${c.focus.client}`, L + 100, 67, { width: 330, height: 12, ellipsis: true, lineBreak: false }); }
  let y = 118;
  const nameWidth = photo ? W - L - R - 108 : W - L - R - 40;
  if (photo) { try { doc.save(); hex(doc, W - R - 43, 162, 48).clip(); doc.image(photo, W - R - 91, 114, { cover: [96, 96], align: "center", valign: "center" }); doc.restore(); } catch { doc.restore(); } }
  doc.fillColor(INK).font("serif").fontSize(c.name.length > 34 ? 22 : 27); y = put(doc, c.name, L, y, { width: nameWidth, lineGap: 0 });
  if (c.titles) { doc.font("sans").fontSize(10).fillColor(SLATE); y = put(doc, c.titles, L, y + 1, { width: nameWidth }); }
  doc.font("bold").fontSize(11.5).fillColor(NAVY); y = put(doc, c.headline, L, y + 7, { width: nameWidth });
  if (c.base) { doc.font("sans").fontSize(9).fillColor(SLATE); y = put(doc, c.base, L, y + 2, { width: nameWidth }); }
  y = Math.max(y, photo ? 212 : 0) + 10;
  doc.moveTo(L, y).lineTo(L + 46, y).lineWidth(2.6).stroke(ORANGE);
  const start = y + 16;

  // Kolom samping: hanya di halaman pertama.
  let s = start;
  const sideHead = (t: string) => { doc.font("bold").fontSize(9.5).fillColor(NAVY); s = put(doc, t, x2, s, { width: side }) + 4; };
  const sideList = (t: string, rows: string[]) => { if (!rows.length) return; sideHead(t); for (const r of rows) { const h = tall(doc, "sans", 8.8, r, side - 11, 1.4); if (s + h > BOTTOM) return; doc.save(); hex(doc, x2 + 3, s + 5.4, 2.7).fill(GOLD); doc.restore(); doc.font("sans").fontSize(8.8).fillColor(INK); s = put(doc, r, x2 + 11, s, { width: side - 11, lineGap: 1.4 }) + 3; } s += 11; };
  sideList(w.competencies, c.competencies.map((k) => k.name));
  if (one) { sideList(w.certifications, c.certifications.map((k) => [k.title, k.when].filter(Boolean).join(", "))); sideList(w.education, c.education.map((k) => [k.title, k.sub, k.when].filter(Boolean).join(", "))); }
  sideList(w.industries, c.industries.slice(0, 8)); sideList(w.languages, c.languages.slice(0, 6)); if (!one) sideList(w.services, c.services.slice(0, 8));
  doc.moveTo(x2 - gap / 2, start).lineTo(x2 - gap / 2, Math.max(s - 12, start + 40)).lineWidth(0.6).stroke(LINE);

  y = start;
  let width = main, onFirst = true;
  const room = (h: number) => { if (y + h <= BOTTOM) return true; if (one) return false; page(); logo(doc, L - 6, 26, 34); doc.font("sans").fontSize(8.5).fillColor(SLATE); put(doc, `${c.name} · ${w.continued}`, L + 54, 40, { width: 340 }); y = TOP + 28; width = W - L - R; onFirst = false; return true; };
  const head = (t: string) => { doc.font("serif").fontSize(13.5).fillColor(NAVY); y = put(doc, t, L, y, { width }) + 5; };
  if (c.summary) { head(w.summary); for (const para of c.summary.split(/\n+/)) { doc.font("sans").fontSize(9.8).fillColor(INK); y = put(doc, para, L, y, { width, lineGap: 3 }) + 4; } y += 9; }
  for (const sec of sections(c, m)) {
    if (one && (sec.title === w.certifications || sec.title === w.education)) continue;
    const lead = sec.items[0]!, need = 24 + tall(doc, "bold", 9.8, lead.title, width - 74) + 26;
    if (!room(need)) break;
    head(sec.title);
    for (const it of sec.items) {
      const tw = width - 78, h = tall(doc, "bold", 9.8, it.title, tw) + (it.sub ? tall(doc, "sans", 9, it.sub, tw) : 0);
      if (!room(h + 6)) break;
      const top = y;
      if (it.when) { doc.font("sans").fontSize(8.6).fillColor(SLATE); put(doc, it.when, L + width - 72, top + 1, { width: 72, align: "right", lineGap: 1 }); }
      doc.font("bold").fontSize(9.8).fillColor(INK); y = put(doc, it.title, L, top, { width: tw });
      if (it.sub) { doc.font("sans").fontSize(9).fillColor(SLATE); y = put(doc, it.sub, L, y, { width: tw }); }
      for (const para of (it.text ?? "").split(/\n+/).filter(Boolean)) { const ph = tall(doc, "sans", 9.1, para, width - 10, 2.2); if (!room(Math.min(ph, 60))) break; if (y + ph > BOTTOM && !one) { const cut = Math.floor(para.length * ((BOTTOM - y) / ph)) - 20, at = para.lastIndexOf(" ", cut); if (at > 80) { doc.font("sans").fontSize(9.1).fillColor(INK); put(doc, para.slice(0, at), L, y + 1, { width: width - 10, lineGap: 2.2 }); y = BOTTOM + 1; room(20); doc.font("sans").fontSize(9.1).fillColor(INK); y = put(doc, para.slice(at + 1), L, y, { width: width - 10, lineGap: 2.2 }) + 1; continue; } } doc.font("sans").fontSize(9.1).fillColor(INK); y = put(doc, para, L, y + 1, { width: width - 10, lineGap: 2.2 }); }
      y += 7;
    }
    y += 8;
  }
  void onFirst;
  const last = doc.bufferedPageRange().count;
  for (let i = first; i < last; i++) {
    doc.switchToPage(i);
    doc.moveTo(L, H - 46).lineTo(W - R, H - 46).lineWidth(0.6).stroke(LINE);
    doc.font("sans").fontSize(7.2).fillColor(SLATE); put(doc, `${m.cvNo} · ${w.updated} ${cvDate(m)} · ${i - first + 1}/${last - first}`, L, H - 39, { width: 300, lineBreak: false });
    put(doc, w.footer, L, H - 28, { width: W - L - R, height: 18, lineGap: 0 });
    if (m.draft) { doc.save(); doc.rotate(-32, { origin: [W / 2, H / 2] }).fillOpacity(0.07).font("bold").fontSize(104).fillColor("#a4262c"); put(doc, "DRAF", 0, H / 2 - 70, { width: W, align: "center" }); doc.restore(); }
  }
  doc.switchToPage(last - 1);
}
export async function cvPdf(c: CvContent, m: CvMeta, photo: Buffer | null) {
  const { doc, done } = newDocument(`${c.name} ${m.cvNo}`);
  drawCv(doc, c, m, photo); doc.end();
  return done;
}
