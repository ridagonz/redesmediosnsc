import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { SITE_URL } from "@/lib/env";
import "./globals.css";

const archivo = localFont({
  src: [
    { path: "./fonts/archivo-latin-wdth-normal.woff2", style: "normal" },
    { path: "./fonts/archivo-latin-wdth-italic.woff2", style: "italic" },
  ],
  weight: "100 900", variable: "--font-archivo", display: "swap",
  declarations: [{ prop: "font-stretch", value: "62% 125%" }],
});
const lectura = localFont({
  src: [
    { path: "./fonts/source-serif-4-latin-wght-normal.woff2", style: "normal" },
    { path: "./fonts/source-serif-4-latin-wght-italic.woff2", style: "italic" },
  ],
  weight: "200 900", variable: "--font-lectura", display: "swap", preload: false,
});

export const metadata: Metadata = { metadataBase: new URL(SITE_URL) };
export const viewport: Viewport = { themeColor: "#000000" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es-CO" className={`${archivo.variable} ${lectura.variable}`}>
      <body>{children}</body>
    </html>
  );
}
