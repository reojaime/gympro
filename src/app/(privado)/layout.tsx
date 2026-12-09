import type { ReactNode } from "react";

// El contenido privado se genera en cada petición: nunca se prerrenderiza ni se
// cachea. Cada página sigue llamando a requireUser().
export const dynamic = "force-dynamic";

export default function PrivateLayout({ children }: { children: ReactNode }) {
  return children;
}
