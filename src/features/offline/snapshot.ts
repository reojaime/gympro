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
/** Quién tiene la sesión abierta en este dispositivo; vacío si nadie. */
export const ACCOUNT_KEY = "gympro:cuenta";

const isOpen = (workout: Workout) =>
  workout.session.status === "active" || workout.session.status === "paused";

/** Una pestaña que se quedó abierta con una cuenta que ya no es la de ahora. */
function otherAccount(userId: string, storage?: Storage) {
  const active = (storage ?? localStorage).getItem(ACCOUNT_KEY);
  return active !== null && active !== userId;
}

/** Esta pantalla es de una sesión que ya no es la abierta en el dispositivo. */
export function isElsewhere(userId: string, storage?: Storage) {
  try {
    return otherAccount(userId, storage);
  } catch {
    return false;
  }
}

/** Devuelve false si la copia no se ha guardado. */
export function saveSnapshot(snapshot: Snapshot, storage?: Storage) {
  try {
    if (otherAccount(snapshot.userId, storage)) return false;
    if (!isOpen(snapshot.workout)) clearSnapshot(storage);
    else (storage ?? localStorage).setItem(SNAPSHOT_KEY, JSON.stringify(snapshot));
    return true;
  } catch {
    return false;
  }
}

export function loadSnapshot(storage?: Storage): Snapshot | null {
  const saved = readSnapshot(storage);
  try {
    return saved && !otherAccount(saved.userId, storage) ? saved : null;
  } catch {
    return null;
  }
}

function readSnapshot(storage?: Storage): Snapshot | null {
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

/** Al cerrar sesión: fuera la copia, y que ninguna pestaña la vuelva a crear. */
export function closeAccount(storage?: Storage) {
  try {
    (storage ?? localStorage).setItem(ACCOUNT_KEY, "");
  } catch {
    // Sin almacenamiento tampoco hay copia que proteger.
  }
  clearSnapshot(storage);
}

const applied = new Set<string>();

/**
 * Aplica lo que el servidor sabía al pintar una pantalla, una sola vez por respuesta
 * (`renderId`): «Atrás» puede volver a montar una pantalla antigua, y con ella no se
 * puede recuperar una cuenta que ya salió.
 */
export function applyServerRender(
  renderId: string,
  userId: string,
  openSessionId: string | null | undefined,
  storage?: Storage,
) {
  if (applied.has(renderId)) return;
  applied.add(renderId);
  discardStale(userId, openSessionId, storage);
}

/**
 * Con sesión abierta: apunta de quién es y borra la copia si ya no corresponde: es de otra cuenta, o ese entrenamiento ya
 * no está abierto. `openSessionId` sin definir significa que no se ha podido saber.
 */
export function discardStale(
  userId: string,
  openSessionId: string | null | undefined,
  storage?: Storage,
) {
  try {
    (storage ?? localStorage).setItem(ACCOUNT_KEY, userId);
  } catch {
    // Sin almacenamiento tampoco hay copia que proteger.
  }
  const saved = readSnapshot(storage);
  if (!saved) return;
  const closed = openSessionId !== undefined && saved.workout.session.id !== openSessionId;
  if (saved.userId !== userId || closed) clearSnapshot(storage);
}
