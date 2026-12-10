import type { Metadata, Viewport } from "next";
import { cookies } from "next/headers";
import type { ReactNode } from "react";
import { ServiceWorker } from "@/components/service-worker";
import { THEME_COOKIE } from "@/lib/theme";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "GYMPRO", template: "%s · GYMPRO" },
  description: "Registro de entrenamientos",
  robots: { index: false, follow: false },
  icons: { icon: "/iconos/icono-192.png", apple: "/iconos/icono-180.png" },
};

const isLight = async () => (await cookies()).get(THEME_COOKIE)?.value === "light";

/** Color de la barra del navegador: el mismo que el fondo (globals.css). */
export async function generateViewport(): Promise<Viewport> {
  return { themeColor: (await isLight()) ? "#f4f6f3" : "#0f1113" };
}

export default async function RootLayout({ children }: { children: ReactNode }) {
  const light = await isLight();
  return (
    <html lang="es-ES" data-theme={light ? "light" : "dark"}>
      <body className="min-h-dvh antialiased">
        <ServiceWorker />
        {children}
      </body>
    </html>
  );
}
