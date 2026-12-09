import type { ReactNode } from "react";
import { BottomNav } from "@/components/bottom-nav";

// El contenido privado se genera en cada petición: nunca se prerrenderiza ni se
// cachea. Cada página sigue llamando a requireUser().
export const dynamic = "force-dynamic";

export default function PrivateLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <main className="mx-auto flex w-full max-w-2xl flex-col gap-5 px-4 pt-6 pb-28">
        {children}
      </main>
      <BottomNav />
    </>
  );
}
