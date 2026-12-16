"use client";

import { Play } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

/** Aviso en el resto de pantallas de que hay un entrenamiento sin cerrar. */
export function ActiveWorkout({ id, name, paused }: { id: string; name: string; paused: boolean }) {
  if (usePathname().startsWith("/entrenar")) return null;
  return (
    <Link
      href={`/entrenar/${id}`}
      className="card flex items-center gap-3 border-accent-ink p-3"
    >
      <Play aria-hidden className="shrink-0 text-accent-ink" />
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold text-accent-ink">
          {paused ? "Entrenamiento en pausa" : "Entrenamiento en curso"}
        </span>
        <span className="block truncate">{name}</span>
      </span>
      <span className="font-semibold">Continuar</span>
    </Link>
  );
}
