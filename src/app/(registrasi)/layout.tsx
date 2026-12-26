import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "@fontsource-variable/fraunces";
import "@fontsource-variable/plus-jakarta-sans";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL("https://trainer.rtiinstitute.id"),
  title: { default: "Associate Trainer RTI Institute", template: "%s | RTI Institute" },
  description: "Registrasi associate trainer RTI Institute untuk praktisi perbankan. Lima langkah pengisian, bisa dilakukan dari ponsel.",
  robots: { index: false, follow: true },
};

export const viewport: Viewport = { themeColor: "#0b1f3a" };

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="id">
      <body>{children}</body>
    </html>
  );
}
