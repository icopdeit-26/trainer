import { Client } from "pg";
import { createDecipheriv } from "node:crypto";

/** Membaca isi pesan terakhir dari database uji, menggantikan kotak masuk. Hanya dipakai terhadap database lokal. */
export async function lastMail(to: string, template: string): Promise<string> {
  const db = new Client({ connectionString: process.env.DIRECT_URL }); await db.connect();
  try {
    const { rows } = await db.query("select id, sealed_body from notification_logs where recipient = $1 and template_code = $2 order by created_at desc limit 1", [to, template]);
    const box = Buffer.from(rows[0].sealed_body, "base64"), d = createDecipheriv("aes-256-gcm", Buffer.from(process.env.FIELD_ENCRYPTION_KEY!, "hex").subarray(0, 32), box.subarray(1, 13));
    d.setAAD(Buffer.from(`notification:${rows[0].id}`)); d.setAuthTag(box.subarray(13, 29));
    return JSON.parse(Buffer.concat([d.update(box.subarray(29)), d.final()]).toString("utf8")) as string;
  } finally { await db.end(); }
}
