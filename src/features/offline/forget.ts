// Tras eliminar una cuenta, se borra del dispositivo todo lo suyo y nada de otra.
import { forgetQueues } from "@/features/workouts/queue";
import { clearSnapshot, loadSnapshot } from "./snapshot";

const IMPORT_DRAFT = "gympro:importar";

export function forgetAccount(userId: string, local?: Storage, session?: Storage) {
  try {
    forgetQueues(userId, local);
    if (loadSnapshot(local)?.userId === userId) clearSnapshot(local);
    const box = session ?? sessionStorage;
    const draft = JSON.parse(box.getItem(IMPORT_DRAFT) ?? "null") as { userId?: string } | null;
    if (draft?.userId === userId) box.removeItem(IMPORT_DRAFT);
  } catch {
    // Sin acceso al almacenamiento no hay nada que borrar.
  }
}
