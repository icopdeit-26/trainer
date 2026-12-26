import type { NextConfig } from "next";

/**
 * Header untuk halaman registrasi publik. Halaman RTI-ATMS memakai CSP bernonce yang lebih ketat dari `src/proxy.ts`,
 * jadi header di sini hanya berlaku untuk alamat registrasi dan berkas statis.
 */
const contentSecurityPolicy = [
  "default-src 'self'",
  // Next.js menulis skrip pemuatan di dalam halaman. Mode pengembangan juga memerlukan eval.
  `script-src 'self' 'unsafe-inline'${process.env.NODE_ENV === "development" ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self'",
  `connect-src 'self'${process.env.NODE_ENV === "development" ? " ws:" : ""}`,
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: contentSecurityPolicy },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  serverExternalPackages: ["pdfkit", "pg", "nodemailer"],
  // Aset PDF dibaca lewat fs saat runtime, jadi harus ikut dilacak ke hasil build.
  outputFileTracingIncludes: { "/**": ["./assets/**"] },
  experimental: {
    cpus: 1,
    workerThreads: false,
    memoryBasedWorkersCount: false,
    webpackMemoryOptimizations: true,
    serverActions: { bodySizeLimit: "9mb" },
  },
  async headers() {
    return ["/", "/daftar", "/api/pendaftaran", "/_next/:path*", "/brand/:path*", "/icon.png", "/robots.txt"].map((source) => ({ source, headers: securityHeaders }));
  },
};

export default nextConfig;
