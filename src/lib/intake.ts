import { isIP } from "node:net";

/**
 * Sambungan ke pendaftaran trainer di rtiinstitute.id. Situs ini tidak menyimpan data trainer:
 * isian diteruskan satu kali ke situs utama, yang memegang data, seleksi, dan pengiriman ke RTICORE.
 */
export class IntakeError extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export interface IntakeConfig { url: URL; token: string }
type Environment = Record<string, string | undefined>;

/** Pendaftaran hanya terbuka bila alamat HTTPS dan token antarserver sudah diisi. */
export function getIntakeConfig(environment: Environment = process.env): IntakeConfig | null {
  const url = URL.parse(environment.RTI_TRAINER_INTAKE_URL?.trim() ?? "");
  const token = environment.RTI_TRAINER_INTAKE_TOKEN?.trim() ?? "";
  if (!url || url.username || url.password || url.search || url.hash) return null;
  const loopback = ["localhost", "127.0.0.1"].includes(url.hostname) && environment.RTI_ALLOW_LOCAL_INTAKE === "1";
  if (url.protocol !== "https:" && !loopback) return null;
  return /^\S{32,256}$/.test(token) ? { url, token } : null;
}

/** Form hanya boleh dikirim dari halaman situs ini sendiri. */
export function requireSameOrigin(headers: Headers): void {
  const host = (headers.get("x-forwarded-host") ?? headers.get("host") ?? "").split(",")[0].trim().toLowerCase();
  const source = URL.parse(headers.get("origin") ?? "")?.host;
  const site = headers.get("sec-fetch-site");
  if (!host || source !== host || (site !== null && site !== "same-origin")) {
    throw new IntakeError(403, "Asal permintaan tidak diizinkan.");
  }
}

/**
 * Hostinger CDN menimpa X-Real-IP dan menambahkan alamat yang terhubung sebagai entri terakhir
 * X-Forwarded-For. Entri sebelumnya dapat diisi pengunjung, jadi tidak dipakai.
 */
export function visitorIp(headers: Headers): string {
  for (const name of ["x-real-ip", "x-forwarded-for"]) {
    const ip = headers.get(name)?.split(",").at(-1)?.trim() ?? "";
    if (isIP(ip)) return ip;
  }
  return "127.0.0.1";
}

/** Pembatas percobaan di memori. Situs utama tetap punya pembatasnya sendiri. */
export function createRateLimiter(limit: number, windowMs: number, maxEntries = 5000) {
  const visits = new Map<string, { count: number; resetAt: number }>();
  return (key: string, now = Date.now()) => {
    const entry = visits.get(key);
    if (entry && entry.resetAt > now) {
      if (entry.count >= limit) throw new IntakeError(429, "Terlalu banyak percobaan. Coba lagi sekitar satu jam lagi.");
      entry.count++;
      return;
    }
    if (visits.size >= maxEntries) {
      for (const [id, item] of visits) if (item.resetAt <= now) visits.delete(id);
      if (visits.size >= maxEntries) visits.delete(visits.keys().next().value!);
    }
    visits.set(key, { count: 1, resetAt: now + windowMs });
  };
}

export async function readForm(request: Request, maxBytes: number): Promise<FormData> {
  const contentType = request.headers.get("content-type") ?? "";
  if (!contentType.toLowerCase().startsWith("multipart/form-data;")) throw new IntakeError(415, "Format kiriman tidak dikenali.");
  if (Number(request.headers.get("content-length")) > maxBytes) throw new IntakeError(413, "Ukuran CV maksimal 3 MB.");
  if (!request.body) throw new IntakeError(400, "Isian kosong. Muat ulang halaman dan coba lagi.");
  const chunks: Uint8Array[] = [];
  let size = 0;
  for await (const chunk of request.body as unknown as AsyncIterable<Uint8Array>) {
    size += chunk.byteLength;
    if (size > maxBytes) throw new IntakeError(413, "Ukuran CV maksimal 3 MB.");
    chunks.push(chunk);
  }
  try {
    return await new Response(Buffer.concat(chunks, size), { headers: { "Content-Type": contentType } }).formData();
  } catch {
    throw new IntakeError(400, "Isian tidak terbaca. Muat ulang halaman dan coba lagi.");
  }
}

const UNAVAILABLE = "Pendaftaran belum terkirim. Isian Anda masih aman di perangkat ini, silakan coba lagi sebentar.";

export async function forwardRegistration(
  config: IntakeConfig,
  input: { data: unknown; cv: File | null; idempotencyKey: string; clientIp: string; userAgent: string | null },
): Promise<string> {
  const body = new FormData();
  body.set("data", JSON.stringify(input.data));
  if (input.cv) body.set("cv", input.cv, input.cv.name);
  let response: Response;
  try {
    response = await fetch(config.url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${config.token}`,
        "Idempotency-Key": input.idempotencyKey,
        "X-RTI-Visitor-IP": input.clientIp,
        ...(input.userAgent ? { "User-Agent": input.userAgent.slice(0, 200) } : {}),
      },
      body,
      redirect: "error",
      cache: "no-store",
      signal: AbortSignal.timeout(25_000),
    });
  } catch {
    throw new IntakeError(502, UNAVAILABLE);
  }
  const result = await response.json().catch(() => null) as { registrationNumber?: unknown; error?: unknown } | null;
  if (response.ok && typeof result?.registrationNumber === "string") return result.registrationNumber;
  // Pesan untuk kesalahan isian boleh diteruskan. Kegagalan sambungan atau token tidak perlu diketahui pendaftar.
  if ([400, 409, 413, 415, 429].includes(response.status) && typeof result?.error === "string") {
    throw new IntakeError(response.status, result.error.slice(0, 300));
  }
  console.error("Trainer intake failed", { status: response.status });
  throw new IntakeError(502, UNAVAILABLE);
}
