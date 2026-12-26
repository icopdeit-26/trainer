import type { Metadata } from "next";
import type { ReactNode } from "react";
import "@fontsource-variable/plus-jakarta-sans";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL("https://trainer.rtiinstitute.id"),
  title: "Trainer RTI Institute",
  description: "Halaman trainer RTI Institute sedang disiapkan.",
  // Halaman sementara: jangan diindeks mesin pencari. Hapus saat situs siap dirilis.
  robots: { index: false, follow: true },
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="id">
      <body>{children}</body>
    </html>
  );
}
