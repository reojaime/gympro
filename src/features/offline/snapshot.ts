// Copia del entrenamiento abierto, guardada en este dispositivo para poder
// seguirlo sin Internet. Se borra al cerrarlo, al cerrar sesión o si entra otra
// cuenta. Los cambios pendientes van aparte, en la cola (workouts/queue.ts).
import { markOwner, readAccountMark, writeAccountMark } from "@/features/auth/account-mark";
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
  // La marca cambia en cuanto se entra o se sale, aunque aún no se haya pintado nada
  // o el dispositivo no deje apuntar la cuenta.
  const mark = readAccountMark();
  if (mark !== null && markOwner(mark) !== userId) return true;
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
    // Hay un solo sitio para la copia y pueden escribir en él varias pantallas: la de
    // un entrenamiento anterior no quita ni pisa la del que se está haciendo.
    if (!isOpen(snapshot.workout)) clearSnapshotOf(snapshot.workout.session.id, storage);
    else if (holdsLaterWorkout(snapshot, storage)) return false;
    else (storage ?? localStorage).setItem(SNAPSHOT_KEY, JSON.stringify(snapshot));
    return true;
  } catch {
    return false;
  }
}

/** La copia guardada es de otro entrenamiento de la misma cuenta, empezado después. */
function holdsLaterWorkout({ userId, workout }: Snapshot, storage?: Storage) {
  const saved = readSnapshot(storage);
  return (
    saved?.userId === userId &&
    saved.workout.session.id !== workout.session.id &&
    Date.parse(saved.workout.session.startedAt) > Date.parse(workout.session.startedAt)
  );
}

/** Borra la copia solo si es de ese entrenamiento. */
export function clearSnapshotOf(sessionId: string, storage?: Storage) {
  if (readSnapshot(storage)?.workout.session.id === sessionId) clearSnapshot(storage);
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
 * puede recuperar una cuenta que ya salió. Tampoco con una respuesta pedida antes de la
 * última entrada o salida: `seenMark` es la marca que llevaba aquella petición.
 */
export function applyServerRender(
  renderId: string,
  userId: string,
  openSessionId: string | null | undefined,
  storage?: Storage,
  seenMark: string | null = null,
) {
  if (applied.has(renderId)) return;
  applied.add(renderId);
  const mark = readAccountMark();
  if (mark === null) {
    // Solo para la sesión que nunca la ha tenido: si la petición llevaba una, es vieja.
    if (seenMark !== null) return;
    writeAccountMark(userId);
  } else if (markOwner(mark) !== userId || mark !== (seenMark ?? userId)) return;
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
    // Sin sitio: mejor sin apunte que con el de antes, que dejaría fuera a quien entra.
    try {
      (storage ?? localStorage).removeItem(ACCOUNT_KEY);
    } catch {
      // Sin almacenamiento tampoco hay copia que proteger.
    }
  }
  const saved = readSnapshot(storage);
  if (!saved) return;
  const closed = openSessionId !== undefined && saved.workout.session.id !== openSessionId;
  if (saved.userId !== userId || closed) clearSnapshot(storage);
}
