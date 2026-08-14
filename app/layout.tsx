import type { Metadata, Viewport } from "next";
import { Inter, Playfair_Display, Space_Grotesk } from "next/font/google";
import "./globals.css";

/* Las tres tipografías del sitio de ZEK, con la misma jerarquía:
   Playfair para display, Space Grotesk para UI y datos, Inter para cuerpo. */

const playfair = Playfair_Display({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--fuente-display",
  display: "swap",
});

const spaceGrotesk = Space_Grotesk({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--fuente-word",
  display: "swap",
});

const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--fuente-body",
  display: "swap",
});

export const metadata: Metadata = {
  title: "ZEK Prospect Finder",
  description:
    "Herramienta interna de ZEK.WEBS para encontrar, analizar y priorizar negocios locales que podrían necesitar una página web.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: "#0E0D0C",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="es">
      <body
        className={`${playfair.variable} ${spaceGrotesk.variable} ${inter.variable}`}
        style={
          {
            "--font-display": "var(--fuente-display), Georgia, serif",
            "--font-word": "var(--fuente-word), system-ui, sans-serif",
            "--font-body": "var(--fuente-body), system-ui, sans-serif",
          } as React.CSSProperties
        }
      >
        {children}
      </body>
    </html>
  );
}
