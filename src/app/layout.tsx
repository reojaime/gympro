import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "GYMPRO",
  description: "Registro de entrenamientos",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { themeColor: "#121416" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="es-ES">
      <body className="min-h-dvh antialiased">
        <main className="mx-auto flex min-h-dvh w-full max-w-sm flex-col justify-center gap-6 px-5 py-10">
          {children}
        </main>
      </body>
    </html>
  );
}
