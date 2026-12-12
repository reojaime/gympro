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

const STARTS_FROM: Change["kind"][] = ["notes", "order"];

export const keyOf =(change: Pick<Change, "kind" | "id">) =>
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
        // Notas y orden se comparan con lo que había antes del PRIMER cambio.
        data: STARTS_FROM.includes(change.kind)
          ? { ...change.data, previous: old.data.previous }
          : change.data,
      }
    : change;
  if (change.kind === "exercise_delete") {
    const ofExercise = (c: Change) => c.kind === "set" && c.set?.exerciseRowId === change.id;
    // Si alguno de esos envíos llegó al servidor, el cambio es nuestro: no es un conflicto.
    const sent = queue
      .filter(ofExercise)
      .flatMap((c) => (c.sent ? [...c.prior, c.op] : c.prior));
    const known = (next.data.known_ops as string[] | undefined) ?? [];
    return [
      ...queue.filter((c) => keyOf(c) !== key && !ofExercise(c)),
      { ...next, data: { ...next.data, known_ops: [...known, ...sent] } },
    ];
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
    const confirmed =
      sent.kind === "notes" ? sent.data.notes : sent.kind === "order" ? sent.data.ids : undefined;
    return [
      {
        ...change,
        base: version ?? change.base,
        prior: [],
        data: confirmed === undefined ? change.data : { ...change.data, previous: confirmed },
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

// `localStorage` se nombra siempre dentro de un try: con el almacenamiento
// bloqueado, solo mencionarlo ya lanza un error.

const PREFIX = "gympro:pendiente:";
/** Lo que no se pudo leer se aparta aquí; no se borra sin que la persona lo diga. */
const DAMAGED = "gympro:danada:";
const storageKey = (userId: string, sessionId: string) => `${PREFIX}${userId}:${sessionId}`;
const damagedKey = (userId: string, sessionId: string) => `${DAMAGED}${userId}:${sessionId}`;

/** Colas que el navegador no dejó guardar: viven mientras la página siga abierta. */
const inMemory = new Map<string, Change[]>();
/** Datos ilegibles que ni siquiera se pudieron apartar. */
const damagedInMemory = new Map<string, string>();

function isChange(item: unknown): item is Change {
  const change = item as Partial<Change> | null;
  return (
    typeof change?.kind === "string" &&
    typeof change.id === "string" &&
    typeof change.op === "string" &&
    Array.isArray(change.prior) &&
    typeof change.data === "object"
  );
}

export function loadQueue(userId: string, sessionId: string, storage?: Storage): Change[] {
  const key = storageKey(userId, sessionId);
  const kept = inMemory.get(key);
  if (kept) return kept;

  let raw: string | null;
  try {
    raw = (storage ?? localStorage).getItem(key);
  } catch {
    return [];
  }
  if (raw === null) return [];

  let saved: unknown;
  try {
    saved = JSON.parse(raw);
  } catch {
    saved = null;
  }
  const good = Array.isArray(saved) ? saved.filter(isChange) : [];
  if (!Array.isArray(saved) || good.length < saved.length) {
    try {
      const box = storage ?? localStorage;
      box.setItem(damagedKey(userId, sessionId), raw);
      saveQueue(userId, sessionId, good, box);
    } catch {
      // No se ha podido apartar: se recuerda para poder avisar igualmente.
      damagedInMemory.set(damagedKey(userId, sessionId), raw);
    }
  }
  return good;
}

/** Devuelve false si el navegador no deja guardar (modo privado, sin espacio). */
export function saveQueue(userId: string, sessionId: string, queue: Change[], storage?: Storage) {
  const key = storageKey(userId, sessionId);
  try {
    const box = storage ?? localStorage;
    if (queue.length) box.setItem(key, JSON.stringify(queue));
    else box.removeItem(key);
    inMemory.delete(key);
    return true;
  } catch {
    inMemory.set(key, queue);
    return false;
  }
}

/** Sesiones de este usuario que tienen una clave con ese prefijo. */
function sessionsWith(prefix: string, userId: string, keys: Iterable<string>) {
  const own = `${prefix}${userId}:`;
  return [...keys].filter((key) => key.startsWith(own)).map((key) => key.slice(own.length));
}

function storedKeys(storage?: Storage) {
  try {
    const box = storage ?? localStorage;
    return Array.from({ length: box.length }, (_, i) => box.key(i) ?? "");
  } catch {
    return [];
  }
}

/** Entrenamientos de ESTE usuario con cambios sin enviar. */
export function pendingSessions(userId: string, storage?: Storage) {
  const keys = new Set([...storedKeys(storage), ...inMemory.keys()]);
  return sessionsWith(PREFIX, userId, keys)
    .map((sessionId) => ({ sessionId, changes: loadQueue(userId, sessionId, storage).length }))
    .filter((item) => item.changes > 0);
}

/** Cambios (de este usuario, o de todos) que se perderían al recargar o salir. */
export function onlyInMemory(userId?: string) {
  const own = userId === undefined ? PREFIX : `${PREFIX}${userId}:`;
  return [...inMemory]
    .filter(([key]) => key.startsWith(own))
    .reduce((sum, [, changes]) => sum + changes.length, 0);
}

export function damagedQueue(userId: string, sessionId: string, storage?: Storage) {
  const key = damagedKey(userId, sessionId);
  try {
    const stored = (storage ?? localStorage).getItem(key);
    if (stored !== null) return stored;
  } catch {
    // Sin acceso: queda lo que se recuerde en memoria.
  }
  return damagedInMemory.get(key) ?? null;
}

export function damagedSessions(userId: string, storage?: Storage) {
  return sessionsWith(DAMAGED, userId, new Set([...storedKeys(storage), ...damagedInMemory.keys()]));
}

export function discardDamaged(userId: string, sessionId: string, storage?: Storage) {
  const key = damagedKey(userId, sessionId);
  damagedInMemory.delete(key);
  try {
    (storage ?? localStorage).removeItem(key);
  } catch {
    // Sin acceso al almacenamiento no hay nada que borrar.
  }
}

/**
 * Borra todo lo que esta cuenta tenga en el dispositivo. Solo al eliminarla. Si el
 * almacenamiento falla, lanza el error: no puede parecer que se ha borrado.
 */
export function forgetQueues(userId: string, storage?: Storage) {
  const box = storage ?? localStorage;
  const keys = Array.from({ length: box.length }, (_, i) => box.key(i) ?? "");
  for (const key of keys) {
    if (key.startsWith(`${PREFIX}${userId}:`) || key.startsWith(`${DAMAGED}${userId}:`)) {
      box.removeItem(key);
    }
  }
}

/** El turno que tiene la pestaña en la que se está apuntando ese entrenamiento. */
export const lockName = (sessionId: string) => `gympro:entreno:${sessionId}`;

/**
 * Borra lo pendiente de un entrenamiento, salvo que alguna pestaña lo tenga abierto o
 * que `allowed` diga que ya no toca: entonces devuelve false. Sin bloqueos del navegador
 * ninguna pestaña puede estar apuntando.
 */
export async function discardPending(
  userId: string,
  sessionId: string,
  locks: LockManager | undefined = globalThis.navigator?.locks,
  storage?: Storage,
  allowed: () => boolean = () => true,
): Promise<boolean> {
  const discard = () => {
    // Se mira al borrar, no antes: puede haber habido una espera.
    if (!allowed()) return false;
    saveQueue(userId, sessionId, [], storage);
    return true;
  };
  if (!locks) return discard();
  return locks.request(lockName(sessionId), { ifAvailable: true }, async (lock) =>
    lock ? discard() : false,
  );
}

/** ¿Deja este navegador guardar datos? Se prueba escribiendo y borrando. */
export function canStore(storage?: Storage) {
  try {
    const box = storage ?? localStorage;
    box.setItem("gympro:prueba", "1");
    box.removeItem("gympro:prueba");
    return true;
  } catch {
    return false;
  }
}
