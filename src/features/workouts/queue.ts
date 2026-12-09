// Cola de cambios pendientes de un entrenamiento. Se guarda en este dispositivo,
// separada por usuario, hasta que el servidor confirma cada cambio.
import type { ExerciseRow, SetRow, Workout } from "./types";

export type Change = {
  kind: "set" | "set_delete" | "exercise" | "exercise_delete" | "order" | "notes";
  id: string;
  /** Se reutiliza en los reintentos. */
  op: string;
  /** Versión de la fila sobre la que se hizo el cambio (0 = nueva). */
  base: number;
  /** Operaciones anteriores sobre la fila enviadas sin respuesta. */
  prior: string[];
  data: Record<string, unknown>;
  /** Fila resultante, para reconstruir la pantalla al recargar. */
  set?: SetRow;
  exercise?: ExerciseRow;
  sent?: boolean;
  force?: boolean;
  history?: boolean;
  /** Motivo del conflicto: la persona tiene que decidir. */
  conflict?: string;
};

export const keyOf = (change: Pick<Change, "kind" | "id">) =>
  change.kind.startsWith("set")
    ? `set:${change.id}`
    : change.kind.startsWith("exercise")
      ? `exercise:${change.id}`
      : change.kind;

/** Un solo cambio pendiente por fila: el último, sobre la versión del primero. */
export function enqueue(queue: Change[], change: Change): Change[] {
  const key = keyOf(change);
  const old = queue.find((c) => keyOf(c) === key);
  const next: Change = old
    ? {
        ...change,
        base: old.base,
        prior: old.sent ? [...old.prior, old.op] : old.prior,
        force: old.force || change.force,
        conflict: old.conflict,
        data:
          change.kind === "notes" ? { ...change.data, previous: old.data.previous } : change.data,
      }
    : change;
  if (change.kind === "exercise_delete") {
    const rest = queue.filter(
      (c) => keyOf(c) !== key && !(c.kind === "set" && c.set?.exerciseRowId === change.id),
    );
    return [...rest, next];
  }
  // Borrar y reordenar van al final: tienen que enviarse después de las altas pendientes.
  if (change.kind === "set_delete" || change.kind === "order") {
    return [...queue.filter((c) => keyOf(c) !== key), next];
  }
  return old ? queue.map((c) => (c === old ? next : c)) : [...queue, next];
}

/** El servidor confirmó `sent`. Si mientras tanto hubo otra edición, sigue pendiente. */
export function acknowledge(queue: Change[], sent: Change, version?: number): Change[] {
  const key = keyOf(sent);
  return queue.flatMap((change) => {
    if (keyOf(change) !== key) return [change];
    if (change.op === sent.op) return [];
    return [
      {
        ...change,
        base: version ?? change.base,
        prior: [],
        data:
          sent.kind === "notes" ? { ...change.data, previous: sent.data.notes } : change.data,
      },
    ];
  });
}

/** Datos del servidor con los cambios aún no enviados por encima. */
export function applyQueue(workout: Workout, queue: Change[]): Workout {
  let { session, exercises, sets } = workout;
  const upsert = <T extends { id: string }>(list: T[], item: T) =>
    list.some((x) => x.id === item.id)
      ? list.map((x) => (x.id === item.id ? item : x))
      : [...list, item];

  for (const change of queue) {
    if (change.kind === "set" && change.set) sets = upsert(sets, change.set);
    if (change.kind === "set_delete") sets = sets.filter((s) => s.id !== change.id);
    if (change.kind === "exercise" && change.exercise) {
      exercises = upsert(exercises, change.exercise);
    }
    if (change.kind === "exercise_delete") {
      exercises = exercises.filter((e) => e.id !== change.id);
      sets = sets.filter((s) => s.exerciseRowId !== change.id);
    }
    if (change.kind === "order") exercises = reorder(exercises, change.data.ids as string[]);
    if (change.kind === "notes") session = { ...session, notes: String(change.data.notes) };
  }
  return { session, exercises, sets };
}

export function reorder(exercises: ExerciseRow[], ids: string[]) {
  const place = (e: ExerciseRow) => (ids.includes(e.id) ? ids.indexOf(e.id) : ids.length);
  return [...exercises]
    .sort((a, b) => place(a) - place(b) || a.position - b.position)
    .map((exercise, position) => ({ ...exercise, position }));
}

// ---------------------------------------------------------------- Almacenamiento

const PREFIX = "gympro:pendiente:";
const storageKey = (userId: string, sessionId: string) => `${PREFIX}${userId}:${sessionId}`;

export function loadQueue(userId: string, sessionId: string, storage: Storage = localStorage) {
  try {
    const saved = JSON.parse(storage.getItem(storageKey(userId, sessionId)) ?? "[]");
    return Array.isArray(saved) ? (saved as Change[]) : [];
  } catch {
    return [];
  }
}

/** Devuelve false si el navegador no deja guardar (modo privado, sin espacio). */
export function saveQueue(
  userId: string,
  sessionId: string,
  queue: Change[],
  storage: Storage = localStorage,
) {
  try {
    if (queue.length) storage.setItem(storageKey(userId, sessionId), JSON.stringify(queue));
    else storage.removeItem(storageKey(userId, sessionId));
    return true;
  } catch {
    return false;
  }
}

/** Entrenamientos de ESTE usuario con cambios sin enviar. */
export function pendingSessions(userId: string, storage: Storage = localStorage) {
  const found: { sessionId: string; changes: number }[] = [];
  for (let i = 0; i < storage.length; i++) {
    const key = storage.key(i);
    if (!key?.startsWith(`${PREFIX}${userId}:`)) continue;
    const sessionId = key.slice(PREFIX.length + userId.length + 1);
    const changes = loadQueue(userId, sessionId, storage).length;
    if (changes) found.push({ sessionId, changes });
  }
  return found;
}
