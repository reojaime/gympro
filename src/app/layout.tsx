import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { cookies } from "next/headers";
import type { ReactNode } from "react";
import { ServiceWorker } from "@/components/service-worker";
import { THEME_COOKIE } from "@/lib/theme";
import "./globals.css";

// Subconjuntos latinos de Marcador. También se precargan en la pantalla sin conexión.
const body = localFont({
  src: [
    { path: "./fonts/barlow-400.woff2", weight: "400" },
    { path: "./fonts/barlow-500.woff2", weight: "500" },
    { path: "./fonts/barlow-600.woff2", weight: "600" },
    { path: "./fonts/barlow-700.woff2", weight: "700" },
  ],
  variable: "--font-barlow",
});
const display = localFont({
  src: [
    { path: "./fonts/barlow-condensed-600.woff2", weight: "600" },
    { path: "./fonts/barlow-condensed-700.woff2", weight: "700" },
  ],
  variable: "--font-barlow-condensed",
});

export const metadata: Metadata = {
  title: { default: "GYMPRO", template: "%s · GYMPRO" },
  description: "Registro de entrenamientos",
  robots: { index: false, follow: false },
  icons: { icon: "/iconos/icono-192.png", apple: "/iconos/icono-180.png" },
};

const isLight = async () => (await cookies()).get(THEME_COOKIE)?.value === "light";

/** Color de la barra del navegador: el mismo que el fondo (globals.css). */
export async function generateViewport(): Promise<Viewport> {
  return { themeColor: (await isLight()) ? "#eef1ea" : "#0e1011" };
}

export default async function RootLayout({ children }: { children: ReactNode }) {
  const light = await isLight();
  return (
    <html
      lang="es-ES"
      data-theme={light ? "light" : "dark"}
      className={`${body.variable} ${display.variable}`}
    >
      <body className="min-h-dvh antialiased">
        <ServiceWorker />
        {children}
      </body>
    </html>
  );
}
