import { asSystem } from "@/db/client";
import { deny, PRIVATE } from "@/lib/http";
import { ALLOWED, authentic, receive } from "@/lib/integration";
import { clientIpHash, hit } from "@/lib/rate-limit";

export async function POST(request: Request, { params }: { params: Promise<{ source: string; kind: string }> }) {
  const { source, kind } = await params, say = (error: string, status: number) => Response.json({ error }, { status, headers: PRIVATE });
  if (!ALLOWED[source] || !process.env.INTEGRATION_API_SECRET) return deny();
  if (!(await hit(`integration:${source}:${await clientIpHash()}`, 60, 60))) return deny(429);
  const raw = Number(request.headers.get("content-length") ?? 0) > 1_000_000 ? null : await request.text();
  if (raw === null || raw.length > 1_000_000) return say("payload_too_large", 413);
  if (!authentic(source, request.headers, raw)) return say("invalid_signature", 401);
  const key = request.headers.get("idempotency-key") ?? "";
  if (!/^[A-Za-z0-9._:-]{8,120}$/.test(key)) return say("idempotency_key_required", 400);
  const r = await asSystem((db) => receive(db, source, kind, key, raw));
  return Response.json(r.body, { status: r.status, headers: PRIVATE });
}
