import type { MetadataRoute } from "next";

/** Hanya halaman registrasi, halaman trainer, dan pemberitahuan privasi yang boleh dirayapi. Izin indeks tetap ditentukan tiap halaman. */
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", allow: ["/$", "/daftar$", "/trainer$", "/privasi$"], disallow: ["/api/", "/app", "/portal", "/undangan", "/masuk", "/atur-sandi", "/lupa-sandi"] } };
}
