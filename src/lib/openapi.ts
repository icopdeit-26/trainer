import "server-only";
import { z } from "zod";
import { ALLOWED, SCHEMAS } from "./integration";

const err = { description: "Ditolak", content: { "application/json": { schema: { type: "object", properties: { error: { type: "string" } } } } } }, sig = [{ name: "X-RTI-Timestamp", in: "header", required: true, schema: { type: "string" }, description: "Detik Unix, berlaku 5 menit" }, { name: "X-RTI-Signature", in: "header", required: true, schema: { type: "string" }, description: "sha256= diikuti HMAC-SHA256 dari <timestamp>.<isi permintaan>" }];
/** Disusun dari skema yang benar-benar dipakai server, jadi tidak dapat berbeda dari perilakunya. */
export function openApi() {
  const paths: Record<string, unknown> = {};
  for (const [source, kinds] of Object.entries(ALLOWED)) for (const kind of kinds) paths[`/api/v1/integrations/${source}/${kind}`] = { post: { summary: `${kind} dari ${source}`, parameters: [...sig, { name: "Idempotency-Key", in: "header", required: true, schema: { type: "string", pattern: "^[A-Za-z0-9._:-]{8,120}$" } }], requestBody: { required: true, content: { "application/json": { schema: z.toJSONSchema(SCHEMAS[kind as keyof typeof SCHEMAS]) } } }, responses: { 200: { description: "Diterima atau diulang" }, 201: { description: "Dibuat" }, 401: err, 403: err, 404: err, 409: err, 422: err, 429: err } } };
  paths["/api/v1/trainers"] = { get: { summary: "Trainer yang menyetujui publikasi, untuk rtiinstitute.id", parameters: sig, responses: { 200: { description: "Daftar trainer" }, 401: err, 403: err } } };
  paths["/api/v1/invoices"] = { get: { summary: "Status tagihan trainer, untuk rticore.store", parameters: sig, responses: { 200: { description: "Daftar tagihan" }, 401: err, 403: err } } };
  return { openapi: "3.1.0", info: { title: "RTI-ATMS API", version: "1.0.0" }, servers: [{ url: process.env.APP_URL }], paths };
}
