import { Download } from "lucide-react";
import Link from "next/link";

const TABS = [
  { key: "lista", href: "/historial", label: "Entrenamientos" },
  { key: "calendario", href: "/historial/calendario", label: "Calendario" },
  { key: "records", href: "/historial/records", label: "Récords" },
] as const;

/** Cabecera común de las tres vistas del historial. */
export function HistoryHeader({ current }: { current: (typeof TABS)[number]["key"] }) {
  return (
    <header className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-3xl font-black tracking-tight">Historial</h1>
        <Link href="/historial/exportar" className="btn text-sm">
          <Download aria-hidden size={18} />
          Exportar
        </Link>
      </div>
      <nav aria-label="Vistas del historial">
        <ul className="flex gap-1 rounded-xl bg-raised p-1 sm:max-w-md">
          {TABS.map((tab) => (
            // Cada pestaña según su texto: «Entrenamientos» no cabe en un tercio a 320 px.
            <li key={tab.key} className="flex-auto">
              <Link
                href={tab.href}
                aria-current={tab.key === current ? "page" : undefined}
                className="flex min-h-11 items-center justify-center rounded-lg px-2 text-sm font-semibold text-muted focus-visible:outline-2 focus-visible:outline-accent-ink aria-[current=page]:bg-surface aria-[current=page]:text-accent-ink"
              >
                {tab.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </header>
  );
}
