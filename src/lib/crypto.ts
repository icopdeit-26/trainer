import "server-only";
import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { secret } from "./env";

export const sha256 = (value: string | Buffer | Uint8Array) => createHash("sha256").update(value).digest("hex");
export const randomToken = (bytes = 32) => randomBytes(bytes).toString("base64url");
/** Alamat IP hanya disimpan sebagai HMAC, sehingga log tidak memuat alamat asli. */
export const keyedHash = (value: string) => createHmac("sha256", secret("AUTH_RATE_LIMIT_SECRET")).update(value).digest("hex");
export const sessionHash = (token: string) => createHmac("sha256", secret("AUTH_SECRET")).update(token).digest("hex");

export function safeEqual(a: string, b: string) {
  const x = createHash("sha256").update(a).digest();
  const y = createHash("sha256").update(b).digest();
  return timingSafeEqual(x, y);
}

// Parameter scrypt setara rekomendasi OWASP (N=2^16, r=8, p=2, 64 MiB), tanpa dependensi biner.
const SCRYPT = { N: 65536, r: 8, p: 2, maxmem: 128 * 1024 * 1024 };
const derive = (password: string, salt: Buffer) =>
  new Promise<Buffer>((resolve, reject) => scrypt(password.normalize("NFKC"), salt, 32, SCRYPT, (e, key) => (e ? reject(e) : resolve(key))));

export async function hashPassword(password: string) {
  const salt = randomBytes(16);
  return `scrypt$65536$8$2$${salt.toString("base64")}$${(await derive(password, salt)).toString("base64")}`;
}
export async function verifyPassword(password: string, stored: string | null) {
  // Tanpa akun pun hash tetap dihitung agar waktu respons tidak membocorkan keberadaan email.
  const [, , , , salt = "AAAAAAAAAAAAAAAAAAAAAA==", hash = ""] = (stored ?? "").split("$");
  const actual = await derive(password, Buffer.from(salt, "base64"));
  const expected = Buffer.from(hash, "base64");
  return stored !== null && expected.length === actual.length && timingSafeEqual(actual, expected);
}

export function encrypt(plain: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", secret("TOTP_ENCRYPTION_KEY").subarray(0, 32), iv);
  const body = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  return ["v1", iv.toString("base64url"), cipher.getAuthTag().toString("base64url"), body.toString("base64url")].join(".");
}
export function decrypt(value: string) {
  const [version, iv, tag, body] = value.split(".");
  if (version !== "v1" || !iv || !tag || !body) throw new Error("Format rahasia tidak dikenal.");
  const decipher = createDecipheriv("aes-256-gcm", secret("TOTP_ENCRYPTION_KEY").subarray(0, 32), Buffer.from(iv, "base64url"));
  decipher.setAuthTag(Buffer.from(tag, "base64url"));
  return Buffer.concat([decipher.update(Buffer.from(body, "base64url")), decipher.final()]).toString("utf8");
}

const FIELD = () => secret("FIELD_ENCRYPTION_KEY").subarray(0, 32);
/** Enkripsi biner AES-256-GCM untuk berkas dan kolom rahasia. Konteks ikut diautentikasi, jadi isi tidak dapat dipindah ke baris lain. */
export function seal(plain: Buffer, context: string): Buffer {
  const iv = randomBytes(12), cipher = createCipheriv("aes-256-gcm", FIELD(), iv);
  cipher.setAAD(Buffer.from(context));
  const body = Buffer.concat([cipher.update(plain), cipher.final()]);
  return Buffer.concat([Buffer.from([1]), iv, cipher.getAuthTag(), body]);
}
export function unseal(box: Buffer, context: string): Buffer {
  if (box[0] !== 1) throw new Error("Format enkripsi tidak dikenal.");
  const d = createDecipheriv("aes-256-gcm", FIELD(), box.subarray(1, 13));
  d.setAAD(Buffer.from(context)); d.setAuthTag(box.subarray(13, 29));
  return Buffer.concat([d.update(box.subarray(29)), d.final()]);
}
export const sealJson = (v: unknown, context: string) => seal(Buffer.from(JSON.stringify(v)), context).toString("base64");
export const unsealJson = <T>(v: string, context: string) => JSON.parse(unseal(Buffer.from(v, "base64"), context).toString("utf8")) as T;
/** Tautan unduhan singkat yang terikat pada akun peminta. Kewenangan tetap diperiksa ulang saat dibuka. */
export const signLink = (path: string, userId: string, exp: number) => createHmac("sha256", secret("AUTH_SECRET")).update(`file:${path}:${userId}:${exp}`).digest("base64url");
/** Bentuk JSON yang stabil supaya hash tidak bergantung pada urutan kunci yang disimpan jsonb. */
export const canonical = (v: unknown): string => Array.isArray(v) ? `[${v.map(canonical).join(",")}]` : v && typeof v === "object" ? `{${Object.entries(v).filter(([, x]) => x !== undefined).sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, x]) => `${JSON.stringify(k)}:${canonical(x)}`).join(",")}}` : JSON.stringify(v ?? null);
