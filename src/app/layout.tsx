import type { Metadata, Viewport } from "next";
import { cookies } from "next/headers";
import type { ReactNode } from "react";
import { THEME_COOKIE } from "@/lib/theme";
import "./globals.css";

export const metadata: Metadata = {
  title: "GYMPRO",
  description: "Registro de entrenamientos",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { themeColor: "#0f1113" };

export default async function RootLayout({ children }: { children: ReactNode }) {
  const light = (await cookies()).get(THEME_COOKIE)?.value === "light";
  return (
    <html lang="es-ES" data-theme={light ? "light" : "dark"}>
      <body className="min-h-dvh antialiased">{children}</body>
    </html>
  );
}
