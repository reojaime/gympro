// Copia del entrenamiento abierto, guardada en este dispositivo para poder
// seguirlo sin Internet. Se borra al cerrarlo, al cerrar sesión o si entra otra
// cuenta. Los cambios pendientes van aparte, en la cola (workouts/queue.ts).
import type { Exercise } from "@/features/exercises/catalog";
import type { History, Workout } from "@/features/workouts/types";

export type Snapshot = {
  userId: string;
  workout: Workout;
  history: History;
  library: Exercise[];
  /** Ajustes de máquina por ejercicio. Las copias antiguas no los tienen. */
  setups?: Record<string, string>;
};

export const SNAPSHOT_KEY = "gympro:sin-conexion";

const isOpen = (workout: Workout) =>
  workout.session.status === "active" || workout.session.status === "paused";

export function saveSnapshot(snapshot: Snapshot, storage?: Storage) {
  if (!isOpen(snapshot.workout)) return clearSnapshot(storage);
  try {
    (storage ?? localStorage).setItem(SNAPSHOT_KEY, JSON.stringify(snapshot));
  } catch {
    // Sin almacenamiento no hay modo sin conexión; la aplicación sigue igual.
  }
}

export function loadSnapshot(storage?: Storage): Snapshot | null {
  try {
    const saved = JSON.parse((storage ?? localStorage).getItem(SNAPSHOT_KEY) ?? "null") as Snapshot | null;
    const complete =
      typeof saved?.userId === "string" &&
      typeof saved.workout?.session?.id === "string" &&
      isOpen(saved.workout) &&
      Array.isArray(saved.workout.exercises) &&
      Array.isArray(saved.workout.sets) &&
      Array.isArray(saved.history?.bests) &&
      Array.isArray(saved.history.sessions) &&
      Array.isArray(saved.library);
    return complete ? saved : null;
  } catch {
    return null;
  }
}

export function clearSnapshot(storage?: Storage) {
  try {
    (storage ?? localStorage).removeItem(SNAPSHOT_KEY);
  } catch {
    // Sin acceso al almacenamiento no hay nada que borrar.
  }
}

/**
 * Borra la copia si ya no corresponde: es de otra cuenta, o ese entrenamiento ya
 * no está abierto. `openSessionId` sin definir significa que no se ha podido saber.
 */
export function discardStale(
  userId: string,
  openSessionId: string | null | undefined,
  storage?: Storage,
) {
  const saved = loadSnapshot(storage);
  if (!saved) return;
  const closed = openSessionId !== undefined && saved.workout.session.id !== openSessionId;
  if (saved.userId !== userId || closed) clearSnapshot(storage);
}
