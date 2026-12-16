"use client";

import { CirclePlay, ClipboardList, Dumbbell, History, House, UserRound } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

// En el móvil caben cinco: Perfil se abre desde el botón de la pantalla de inicio.
const ITEMS = [
  { href: "/inicio", label: "Inicio", Icon: House },
  { href: "/entrenar", label: "Entrenar", Icon: CirclePlay },
  { href: "/historial", label: "Historial", Icon: History },
  { href: "/rutinas", label: "Rutinas", Icon: ClipboardList },
  { href: "/ejercicios", label: "Ejercicios", Icon: Dumbbell },
  { href: "/perfil", label: "Perfil", Icon: UserRound, wideOnly: true },
];

/** Móvil: barra inferior. Tablet: columna estrecha. PC: barra lateral. */
export function AppNav() {
  const pathname = usePathname();
  return (
    <nav
      aria-label="Principal"
      className="fixed inset-x-0 bottom-0 z-10 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] md:inset-y-0 md:right-auto md:w-24 md:border-t-0 md:border-r md:pb-0 lg:w-60"
    >
      <p aria-hidden className="hidden px-6 pt-7 pb-6 font-display text-3xl font-bold lg:block">
        GYM<span className="text-accent-ink">PRO</span>
      </p>
      <ul className="flex md:flex-col md:gap-1 md:px-2 md:pt-6 lg:px-3 lg:pt-0">
        {ITEMS.map(({ href, label, Icon, wideOnly }) => {
          const active = pathname === href || pathname.startsWith(`${href}/`);
          return (
            <li key={href} className={`flex-1 md:flex-none ${wideOnly ? "hidden md:block" : ""}`}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={`flex h-16 flex-col items-center justify-center gap-1 text-xs font-medium focus-visible:outline-3 focus-visible:-outline-offset-3 focus-visible:outline-accent-ink md:rounded-xl lg:h-12 lg:flex-row lg:justify-start lg:gap-3 lg:px-3 lg:text-base ${
                  active
                    ? "text-accent-ink md:bg-raised"
                    : "text-muted hover:text-text md:hover:bg-raised"
                }`}
              >
                <Icon aria-hidden size={22} />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
