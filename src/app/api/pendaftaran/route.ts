import { NextResponse } from "next/server";
import { createRateLimiter, forwardRegistration, getIntakeConfig, IntakeError, readForm, requireSameOrigin, visitorIp } from "@/lib/intake";
import { MAX_CV_BYTES } from "@/lib/registration";
import { RegistrationSchema } from "@/lib/registration-schema";

const UUID_V4 = /^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/i;
const limitVisits = createRateLimiter(10, 60 * 60 * 1000);
const reply = (body: object, status = 200) => NextResponse.json(body, { status, headers: { "Cache-Control": "private, no-store" } });

async function readCv(entry: FormDataEntryValue | null): Promise<File | null> {
  if (!(entry instanceof File) || !entry.size) return null;
  if (entry.size > MAX_CV_BYTES) throw new IntakeError(413, "Ukuran CV maksimal 3 MB.");
  const head = Buffer.from(await entry.slice(0, 5).arrayBuffer()).toString("latin1");
  if (head !== "%PDF-") throw new IntakeError(415, "CV harus berupa berkas PDF.");
  return entry;
}

function parseData(value: FormDataEntryValue | null): unknown {
  try {
    return typeof value === "string" ? JSON.parse(value) : null;
  } catch {
    return null;
  }
}

export async function POST(request: Request) {
  try {
    const config = getIntakeConfig();
    if (!config) throw new IntakeError(503, "Pendaftaran online belum dibuka.");
    requireSameOrigin(request.headers);
    const clientIp = visitorIp(request.headers);
    limitVisits(clientIp);
    const idempotencyKey = request.headers.get("idempotency-key") ?? "";
    if (!UUID_V4.test(idempotencyKey)) throw new IntakeError(400, "Muat ulang halaman dan coba lagi.");

    const form = await readForm(request, MAX_CV_BYTES + 64 * 1024);
    const parsed = RegistrationSchema.safeParse(parseData(form.get("data")));
    if (!parsed.success) throw new IntakeError(400, parsed.error.issues[0]?.message ?? "Mohon lengkapi isian.");
    const registrationNumber = await forwardRegistration(config, {
      data: parsed.data,
      cv: await readCv(form.get("cv")),
      idempotencyKey,
      clientIp,
      userAgent: request.headers.get("user-agent"),
    });
    return reply({ registrationNumber }, 201);
  } catch (error) {
    if (error instanceof IntakeError) return reply({ error: error.message }, error.status);
    console.error("Registration route failed", { errorType: error instanceof Error ? error.name : "Unknown" });
    return reply({ error: "Pendaftaran belum terkirim. Silakan coba lagi." }, 500);
  }
}
