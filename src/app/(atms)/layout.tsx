import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";

const jakarta = localFont({ src: "../../fonts/PlusJakartaSans.woff2", variable: "--font-jakarta", weight: "200 800", display: "swap" });
const fraunces = localFont({ src: "../../fonts/Fraunces.woff2", variable: "--font-fraunces", weight: "100 900", display: "swap" });

export const metadata: Metadata = {
  title: { default: "RTI Trainer", template: "%s · RTI Trainer" },
  description: "Portal associate trainer RTI Institute untuk profil, CV, jadwal, dan persetujuan.",
  robots: { index: false },
};
export const viewport: Viewport = { themeColor: "#10243a" };
// Nonce CSP berubah pada setiap permintaan, jadi seluruh halaman dirender dinamis.
export const dynamic = "force-dynamic";

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id" className={`${jakarta.variable} ${fraunces.variable}`}>
      <body>{children}</body>
    </html>
  );
}
