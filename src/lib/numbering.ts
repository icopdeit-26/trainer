import "server-only";
import { sql } from "drizzle-orm";
import type { Db } from "@/db/client";
import { today } from "./labels";

const SERIES = { trainer: "TRN", invitation: "INV", batch: "BCH", cv: "CV", assignment: "ASN", consent: "CNS", proposal: "PRP", requirement: "REQ", dsr: "DSR", contract: "CTR", invoice: "TGH", asset: "KNA", incident: "INC", ai: "AIJ" } as const;
/** Satu baris penghitung per seri dan tahun. Kunci baris menahan penomoran serentak sampai transaksi selesai. */
export async function nextNumber(db: Db, series: keyof typeof SERIES) {
  const year = Number(today().slice(0, 4));
  const { rows } = await db.execute<{ last_value: number }>(sql`insert into number_sequences(prefix, year, last_value) values (${SERIES[series]}, ${year}, 1)
    on conflict (prefix, year) do update set last_value = number_sequences.last_value + 1 returning last_value`);
  return `${SERIES[series]}-${year}-${String(rows[0]!.last_value).padStart(4, "0")}`;
}
