// Tras eliminar una cuenta, se borra del dispositivo todo lo suyo y nada de otra.
import { DRAFT_KEY, draftKey } from "@/features/routines/import/draft";
import { screenKey } from "@/features/workouts/screen";
import { forgetQueues } from "@/features/workouts/queue";
import { ACCOUNT_KEY, SNAPSHOT_KEY } from "./snapshot";

function removeIfOwned(box: Storage, key: string, userId: string) {
  const saved = JSON.parse(box.getItem(key) ?? "null") as { userId?: string } | null;
  if (saved?.userId === userId) box.removeItem(key);
}

/**
 * Intenta cada parte por separado. Devuelve false si alguna no se ha podido borrar o
 * comprobar, para avisar a la persona.
 */
export function forgetAccount(userId: string, local?: Storage, session?: Storage) {
  const steps = [
    () => forgetQueues(userId, local),
    () => (local ?? localStorage).removeItem(screenKey(userId)),
    () => removeIfOwned(local ?? localStorage, SNAPSHOT_KEY, userId),
    () => removeIfOwned(session ?? sessionStorage, DRAFT_KEY, userId),
    () => (session ?? sessionStorage).removeItem(draftKey(userId)),
    () => {
      const box = local ?? localStorage;
      // Vacía, no borrada: sin la marca, una pestaña antigua podría volver a guardar.
      if (box.getItem(ACCOUNT_KEY) === userId) box.setItem(ACCOUNT_KEY, "");
    },
  ];
  let complete = true;
  for (const step of steps) {
    try {
      step();
    } catch {
      complete = false;
    }
  }
  return complete;
}
