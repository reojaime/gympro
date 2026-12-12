// Lo que el navegador no dejó guardar se pierde al recargar o salir: que pregunte antes.
import { useEffect } from "react";
import { onlyInMemory } from "@/features/workouts/queue";

let allowed: { userId: string; until: number } | null = null;

/**
 * «Cerrar sesión» ya ha avisado de lo que perderá esa cuenta: no se pregunta dos veces.
 * Vale solo para lo suyo y solo en el momento de salir.
 */
export function allowLeave(userId: string) {
  allowed = { userId, until: Date.now() + 2000 };
}

function wouldLose() {
  const forgiven = allowed && Date.now() < allowed.until ? onlyInMemory(allowed.userId) : 0;
  return onlyInMemory() > forgiven;
}

export function useUnsavedWarning() {
  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => {
      if (wouldLose()) event.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, []);
}
