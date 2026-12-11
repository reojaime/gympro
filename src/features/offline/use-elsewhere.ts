"use client";

import { useSyncExternalStore } from "react";
import { isElsewhere } from "./snapshot";

/** Avisa cuando otra pestaña cierra la sesión o entra con otra cuenta. */
function watchAccount(changed: () => void) {
  // La propia pestaña no recibe "storage": al abrir se vuelve a mirar una vez.
  const first = window.setTimeout(changed, 0);
  window.addEventListener("storage", changed);
  document.addEventListener("visibilitychange", changed);
  return () => {
    window.clearTimeout(first);
    window.removeEventListener("storage", changed);
    document.removeEventListener("visibilitychange", changed);
  };
}

/** True si la sesión de esta pantalla ya no es la abierta en el dispositivo. */
export function useElsewhere(userId: string | undefined) {
  return useSyncExternalStore(
    watchAccount,
    () => userId !== undefined && isElsewhere(userId),
    () => false,
  );
}
