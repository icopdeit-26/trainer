import assert from "node:assert/strict";
import { createServer, type IncomingMessage } from "node:http";
import type { AddressInfo } from "node:net";
import { after, before, test } from "node:test";
import { createRateLimiter, forwardRegistration, getIntakeConfig, IntakeError, readForm, requireSameOrigin, visitorIp } from "../src/lib/intake.ts";

const token = "t".repeat(40);
let reply: { status: number; body: unknown } = { status: 201, body: {} };
let received: { headers: IncomingMessage["headers"]; body: string } | null = null;
const server = createServer(async (request, response) => {
  const chunks: Buffer[] = [];
  for await (const chunk of request) chunks.push(chunk as Buffer);
  received = { headers: request.headers, body: Buffer.concat(chunks).toString("latin1") };
  response.writeHead(reply.status, { "Content-Type": "application/json" }).end(JSON.stringify(reply.body));
});
before(() => new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve)));
after(() => { server.close(); });

const config = () => getIntakeConfig({
  RTI_TRAINER_INTAKE_URL: `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/requests/trainer`, RTI_TRAINER_INTAKE_TOKEN: token, RTI_ALLOW_LOCAL_INTAKE: "1",
})!;
const send = (cv: File | null = null) => forwardRegistration(config(), { data: { name: "Contoh" }, cv, idempotencyKey: "kunci", clientIp: "203.0.113.7", userAgent: "uji" });
const status = (expected: number) => (error: unknown) => error instanceof IntakeError && error.status === expected;

test("pendaftaran tertutup tanpa alamat HTTPS dan token yang cukup panjang", () => {
  const url = "https://rtiinstitute.id/api/requests/trainer";
  assert.ok(getIntakeConfig({ RTI_TRAINER_INTAKE_URL: url, RTI_TRAINER_INTAKE_TOKEN: token }));
  assert.equal(getIntakeConfig({}), null);
  assert.equal(getIntakeConfig({ RTI_TRAINER_INTAKE_URL: url, RTI_TRAINER_INTAKE_TOKEN: "pendek" }), null);
  assert.equal(getIntakeConfig({ RTI_TRAINER_INTAKE_URL: url.replace("https", "http"), RTI_TRAINER_INTAKE_TOKEN: token }), null);
  assert.equal(getIntakeConfig({ RTI_TRAINER_INTAKE_URL: "http://localhost:3000/x", RTI_TRAINER_INTAKE_TOKEN: token }), null);
});

test("meneruskan data, CV, token, dan alamat pengunjung", async () => {
  reply = { status: 201, body: { ok: true, registrationNumber: "AT-2026-UJI" } };
  assert.equal(await send(new File(["%PDF-1.7"], "cv.pdf", { type: "application/pdf" })), "AT-2026-UJI");
  assert.equal(received?.headers.authorization, `Bearer ${token}`);
  assert.equal(received?.headers["idempotency-key"], "kunci");
  assert.equal(received?.headers["x-rti-visitor-ip"], "203.0.113.7");
  assert.match(received!.body, /name="data"[\s\S]*Contoh[\s\S]*filename="cv\.pdf"/);
});

test("pesan isian diteruskan, kegagalan sambungan disamarkan", async () => {
  reply = { status: 400, body: { error: "Pilih minimal satu cara mengajar" } };
  await assert.rejects(send(), (error) => status(400)(error) && (error as Error).message.includes("cara mengajar"));
  for (const code of [401, 403, 500]) {
    reply = { status: code, body: { error: "token salah" } };
    await assert.rejects(send(), (error) => status(502)(error) && !(error as Error).message.includes("token"));
  }
});

test("hanya menerima kiriman dari halaman sendiri", () => {
  const headers = (change: Record<string, string>) => new Headers({ host: "trainer.rtiinstitute.id", origin: "https://trainer.rtiinstitute.id", "sec-fetch-site": "same-origin", ...change });
  assert.doesNotThrow(() => requireSameOrigin(headers({})));
  assert.throws(() => requireSameOrigin(headers({ origin: "https://contoh.invalid" })), status(403));
  assert.throws(() => requireSameOrigin(headers({ "sec-fetch-site": "same-site" })), status(403));
  assert.throws(() => requireSameOrigin(new Headers({ host: "trainer.rtiinstitute.id" })), status(403));
});

test("alamat pengunjung memakai entri terakhir yang ditulis CDN", () => {
  assert.equal(visitorIp(new Headers({ "x-forwarded-for": "10.0.0.1, 203.0.113.9" })), "203.0.113.9");
  assert.equal(visitorIp(new Headers({ "x-real-ip": "203.0.113.5", "x-forwarded-for": "10.0.0.1" })), "203.0.113.5");
  assert.equal(visitorIp(new Headers({ "x-real-ip": "bukan-ip" })), "127.0.0.1");
});

test("percobaan dibatasi per pengunjung dan terbuka lagi setelah waktunya", () => {
  const limit = createRateLimiter(2, 1000);
  limit("a", 0); limit("a", 1);
  assert.throws(() => limit("a", 2), status(429));
  assert.doesNotThrow(() => limit("b", 2));
  assert.doesNotThrow(() => limit("a", 1001));
});

test("kiriman yang terlalu besar dihentikan", async () => {
  const body = new FormData();
  body.set("data", "x".repeat(5000));
  await assert.rejects(readForm(new Request("http://localhost", { method: "POST", body }), 1000), status(413));
  assert.equal((await readForm(new Request("http://localhost", { method: "POST", body }), 10_000)).get("data"), "x".repeat(5000));
  await assert.rejects(readForm(new Request("http://localhost", { method: "POST", body: "{}" }), 1000), status(415));
});
