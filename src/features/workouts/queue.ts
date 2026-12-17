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
  /** De qué ejercicio era la serie borrada (no viaja al servidor). */
  exerciseRowId?: string;
  /** Pudo llegar al servidor y no hay un rechazo suyo: no se cambia ni se descarta. */
  sent?: boolean;
  /** Solo en colas antiguas. No se reenvía. */
  force?: boolean;
  history?: boolean;
  /** Motivo del conflicto: la persona tiene que decidir. */
  conflict?: string;
  /**
   * Escrito sin ver lo que tiene delante (otra pestaña, con lo de aquí solo en
   * memoria): no se encadena con ello, decide el servidor.
   */
  apart?: boolean;
};

const STARTS_FROM: Change["kind"][] = ["notes", "order"];

export const keyOf =(change: Pick<Change, "kind" | "id">) =>
  change.kind.startsWith("set")
    ? `set:${change.id}`
    : change.kind.startsWith("exercise")
      ? `exercise:${change.id}`
      : change.kind;

/** El cambio es de una serie de ese ejercicio. */
const belongsTo = (change: Change, exerciseId: string) =>
  (change.kind === "set" && change.set?.exerciseRowId === exerciseId) ||
  (change.kind === "set_delete" && change.exerciseRowId === exerciseId);

/** Su valor de antes es el de la orden que va por delante. */
const carryPrevious = (change: Change, from: Change) =>
  STARTS_FROM.includes(change.kind)
    ? { ...change.data, previous: from.data.previous }
    : change.data;

const lastOf = (queue: Change[], key: string) => [...queue].reverse().find((c) => keyOf(c) === key);

/**
 * Añade un cambio. Lo que aún no ha salido (o el servidor ya ha contestado) se junta
 * con lo nuevo. Lo que pudo salir no se toca: lo nuevo va detrás, en otra entrada de la
 * misma fila, que no se envía hasta que la primera tenga respuesta.
 */
export function enqueue(queue: Change[], change: Change): Change[] {
  const key = keyOf(change);
  const tail = lastOf(queue, key);
  // Sin peso, el servidor no lo aplicó: la corrección es un cambio nuevo, sin aviso.
  const refused = tail?.conflict === "weight_required";
  const replaces = tail !== undefined && (!tail.sent || tail.conflict !== undefined);
  let next = change;
  if (tail) {
    next = {
      ...change,
      base: tail.base,
      prior: replaces && tail.sent && !refused ? [...tail.prior, tail.op] : tail.prior,
      conflict: replaces && !refused ? tail.conflict : undefined,
      apart: replaces ? tail.apart : undefined,
      data: carryPrevious(change, tail),
    };
    if (change.kind === "set_delete") {
      next.exerciseRowId ??= tail.set?.exerciseRowId ?? tail.exerciseRowId;
    }
  }
  const rest = replaces ? queue.filter((c) => c !== tail) : queue;

  if (change.kind === "exercise_delete") return removeExercise(queue, rest, next);
  // Borrar y reordenar van al final: tienen que enviarse después de las altas pendientes.
  if (change.kind === "set_delete" || change.kind === "order") return [...rest, next];
  return replaces ? queue.map((c) => (c === tail ? next : c)) : [...queue, next];
}

/** Quitar un ejercicio no borra de la cola nada que pueda haber salido. */
function removeExercise(queue: Change[], rest: Change[], removal: Change): Change[] {
  const own = queue.filter((c) => keyOf(c) === keyOf(removal));
  const sets = queue.filter((c) => belongsTo(c, removal.id));
  const neverLeft =
    own.some((c) => c.kind === "exercise" && c.base === 0) &&
    [...own, ...sets].every((c) => !c.sent && c.conflict !== "changed");
  if (neverLeft) {
    // Las órdenes antiguas no traían el orden anterior.
    const without = (ids: unknown) =>
      (ids as string[] | undefined)?.filter((id) => id !== removal.id);
    return queue
      .filter((c) => !own.includes(c) && !sets.includes(c))
      .map((c) =>
        c.kind === "order" && !c.sent
          ? { ...c, data: { ids: without(c.data.ids), previous: without(c.data.previous) } }
          : c,
      );
  }
  // Las series salen antes que el borrado; son de aquí, así que no son un conflicto.
  const known = (removal.data.known_ops as string[] | undefined) ?? [];
  const ours = sets.flatMap((c) => [...c.prior, c.op]);
  return [...rest, { ...removal, data: { ...removal.data, known_ops: [...known, ...ours] } }];
}

/**
 * El borrado de un ejercicio espera a que no quede nada de sus series. Y nada de un
 * ejercicio nuevo (una serie suya o un orden que lo nombra) sale antes que su alta.
 * El alta es la primera entrada de su fila: una edición rezagada detrás de una baja
 * no retiene nada, o la baja, la edición y las series se esperarían entre sí.
 */
function waits(change: Change, queue: Change[]) {
  const adding = (id: unknown) => {
    const first = queue.find((c) => keyOf(c) === `exercise:${id}`);
    return first?.kind === "exercise" && first.base === 0;
  };
  // Las colas antiguas no guardaban la fila: queda lo que viaja al servidor.
  if (change.kind === "set") {
    return adding(change.set?.exerciseRowId ?? change.data.session_exercise_id);
  }
  if (change.kind === "order") return (change.data.ids as string[]).some(adding);
  return (
    change.kind === "exercise_delete" &&
    queue.some(
      (c) =>
        belongsTo(c, change.id) || (c.kind === "set_delete" && c.exerciseRowId === undefined),
    )
  );
}
/**
 * Lo siguiente que se puede enviar: la primera entrada de su fila, sin conflicto y sin
 * nada que tenga que salir antes.
 */
export function nextToSend(queue: Change[]) {
  const rows = new Set<string>();
  return queue.find((change) => {
    const first = !rows.has(keyOf(change));
    rows.add(keyOf(change));
    return first && !change.conflict && !waits(change, queue);
  });
}

/** Lo que se encuentra guardado pudo haber salido antes de cerrar la página. */
export const asSent = (queue: Change[]) =>
  queue.map((c) => (c.sent || c.conflict ? c : { ...c, sent: true }));

/** El servidor confirmó `sent`. Si la orden ya no está, la respuesta llega tarde. */
export function acknowledge(queue: Change[], sent: Change, version?: number): Change[] {
  if (!queue.some((c) => c.op === sent.op)) return queue;
  const key = keyOf(sent);
  const confirmed =
    sent.kind === "notes" ? sent.data.notes : sent.kind === "order" ? sent.data.ids : undefined;
  let first = true;
  return queue
    .filter((c) => c.op !== sent.op)
    .map((change) => {
      if (keyOf(change) === key && first) {
        first = false;
        // Sigue sobre lo que su autor vio: no se pone al día.
        if (change.apart) return change;
        return {
          ...change,
          base: version ?? change.base,
          prior: [],
          data: confirmed === undefined ? change.data : { ...change.data, previous: confirmed },
        };
      }
      // El borrado del ejercicio reconoce como suyo lo que se acaba de guardar.
      if (change.kind === "exercise_delete" && !change.apart && belongsTo(sent, change.id)) {
        const known = (change.data.known_ops as string[] | undefined) ?? [];
        return { ...change, data: { ...change.data, known_ops: [...known, sent.op] } };
      }
      return change;
    });
}

/**
 * El servidor no aplicó `sent`: por un conflicto, o porque no es válido (`reason`
 * null). Si detrás hay algo más nuevo de la misma fila, es eso lo que cuenta.
 */
export function reject(queue: Change[], sent: Change, reason: string | null): Change[] {
  const at = queue.findIndex((c) => c.op === sent.op);
  if (at < 0) return queue;
  const old = queue[at];
  const behind = queue.slice(at + 1).filter((c) => keyOf(c) === keyOf(old));
  // Solo lo que se escribió encima de `sent`.
  const cut = behind.findIndex((c) => c.apart);
  const newer = cut < 0 ? behind : behind.slice(0, cut);
  const last = newer.at(-1);

  if (!last) {
    return queue.map((c) =>
      c !== old ? c : reason === null ? { ...c, sent: false } : { ...c, conflict: reason },
    );
  }
  if (reason === null || reason === "weight_required") {
    // No entró, seguro. Un alta que ya se quería quitar no deja nada que hacer.
    if (old.kind === "exercise" && old.base === 0 && last.kind === "exercise_delete") {
      return queue.filter((c) => keyOf(c) !== keyOf(old) && !belongsTo(c, old.id));
    }
    // Sale la siguiente en su lugar.
    const [next] = newer;
    const moved: Change = {
      ...next,
      base: old.base,
      prior: old.prior,
      conflict: undefined,
      data: carryPrevious(next, old),
    };
    return queue.filter((c) => c !== old).map((c) => (c === next ? moved : c));
  }
  // Conflicto: queda una sola entrada con lo último que se quiso. Que el
  // entrenamiento esté cerrado no demuestra que lo anterior no entrara.
  const replaced = [old, ...newer.slice(0, -1)];
  const merged: Change = {
    ...last,
    base: old.base,
    prior: replaced.flatMap((c) => [...c.prior, c.op]),
    conflict: reason,
    data: carryPrevious(last, old),
  };
  return queue.filter((c) => !replaced.includes(c)).map((c) => (c === last ? merged : c));
}

/** Lo enviado sin respuesta aún puede llegar: no se descarta. */
export const canDiscard = (change: Change) => !change.sent || change.conflict !== undefined;

/** Descartarlo se lleva el ejercicio: es su alta y no hay nada suyo por delante. */
export const dropsExercise = (queue: Change[], change: Change) =>
  change.kind === "exercise" &&
  change.base === 0 &&
  change.conflict !== "changed" &&
  queue.find((c) => keyOf(c) === keyOf(change))?.op === change.op;

/**
 * Renuncia a una entrada, y solo a ella. Si es el alta de un ejercicio que no entró,
 * se quita el ejercicio con sus series (se avisa antes).
 */
export function discardChange(queue: Change[], op: string): Change[] {
  const change = queue.find((c) => c.op === op);
  if (!change || !canDiscard(change)) return queue;
  if (!dropsExercise(queue, change)) return queue.filter((c) => c !== change);
  return queue.filter((c) => keyOf(c) !== keyOf(change) && !belongsTo(c, change.id));
}

/** Lo que un descarte se lleva o da por visto: si esto varía, ya no es el mismo. */
export function discardScope(queue: Change[], change: Change) {
  const drops = dropsExercise(queue, change);
  return queue
    .filter((c) => keyOf(c) === keyOf(change) || (drops && belongsTo(c, change.id)))
    .map((c) => c.op)
    .join();
}

/**
 * Tras un descarte, las filas de ese cambio vuelven a lo que hay en el servidor, con lo
 * que siga pendiente de ellas por encima. El resto de la pantalla no se toca: puede ser
 * más nuevo que la lectura.
 */
export function restore(workout: Workout, saved: Workout, dropped: Change, queue: Change[]) {
  const { id, kind } = dropped;
  const ofExercise = kind === "exercise" || kind === "exercise_delete";
  let { session, exercises, sets } = workout;
  const back = <T extends { id: string }>(list: T[], item: T | undefined) =>
    item === undefined
      ? list.filter((x) => x.id !== id)
      : list.some((x) => x.id === id)
        ? list.map((x) => (x.id === id ? item : x))
        : [...list, item];

  if (kind === "set" || kind === "set_delete") {
    sets = back(sets, saved.sets.find((s) => s.id === id));
  }
  if (ofExercise) {
    const theirs = saved.exercises.find((e) => e.id === id);
    const hidden = !exercises.some((e) => e.id === id);
    exercises = back(exercises, theirs);
    // Si no existe, o estaba quitado de la vista, sus series son las del servidor.
    if (!theirs || hidden) {
      sets = [
        ...sets.filter((s) => s.exerciseRowId !== id),
        ...saved.sets.filter((s) => s.exerciseRowId === id),
      ];
    }
  }
  if (kind === "order") {
    const ids = [...saved.exercises].sort((a, b) => a.position - b.position).map((e) => e.id);
    exercises = reorder(exercises, ids);
  }
  if (kind === "notes") session = { ...session, notes: saved.session.notes };

  // Lo que está por quitar no vuelve a la vista.
  const own = queue.filter(
    (c) =>
      keyOf(c) === keyOf(dropped) ||
      belongsTo(c, id) ||
      c.kind === "exercise_delete" ||
      (ofExercise && c.kind === "order"),
  );
  return applyQueue({ session, exercises, sets }, own);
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

/**
 * Colas que no se han podido escribir: viven mientras la página siga abierta. `base`
 * son las operaciones que había guardadas cuando se escribieron.
 */
const inMemory = new Map<string, { queue: Change[]; base: Change[] }>();
/** La última cola leída o escrita en el dispositivo por esta página. */
const known = new Map<string, Change[]>();
/** Datos ilegibles que ni siquiera se pudieron apartar. */
const damagedInMemory = new Map<string, string>();

type Fields = Record<string, unknown>;
type Check = (value: unknown) => boolean;
const isObject = (value: unknown): value is Fields =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const are = (row: Fields, type: "string" | "number" | "boolean", keys: string[]) =>
  keys.every((key) => typeof row[key] === type);
const text: Check = (value) => typeof value === "string";
const flag: Check = (value) => typeof value === "boolean";
/** Finito: al enviarlo, JSON convierte lo demás en «sin valor». */
const num: Check = (value) => typeof value === "number" && Number.isFinite(value);
const numOrNull: Check = (value) => value === null || num(value);
const textOrNull: Check = (value) => value === null || text(value);
/** Presentes: la pantalla solo sabe distinguir un número de "nada". */
const numbersOrNull = (row: Fields, keys: string[]) => keys.every((key) => numOrNull(row[key]));
const isTextList = (value: unknown) => Array.isArray(value) && value.every(text);
const optionalList = (value: unknown) => value === undefined || isTextList(value);

const isSetRow = (row: unknown) =>
  isObject(row) &&
  are(row, "string", ["id", "exerciseRowId"]) &&
  are(row, "number", ["position", "version"]) &&
  are(row, "boolean", ["warmup", "completed"]) &&
  numbersOrNull(row, ["weight", "reps", "rir", "rpe"]) &&
  [row.completedAt, row.restEndsAt].every((at) => !at || typeof at === "string");

const isExerciseRow = (row: unknown) =>
  isObject(row) &&
  are(row, "string", ["id", "exerciseId", "name", "loadType", "notes"]) &&
  are(row, "number", ["position", "version", "restSeconds"]) &&
  numbersOrNull(row, [
    "targetSets",
    "repsMin",
    "repsMax",
    "targetWeight",
    "targetRir",
    "targetRpe",
  ]);

/** Cada campo que se envía: de cuál de la fila sale y qué puede valer. */
type Sent = Record<string, [string, Check]>;
const SET_DATA: Sent = {
  session_exercise_id: ["exerciseRowId", text],
  weight_kg: ["weight", numOrNull],
  reps: ["reps", numOrNull],
  rir: ["rir", numOrNull],
  rpe: ["rpe", numOrNull],
  is_warmup: ["warmup", flag],
  is_completed: ["completed", flag],
  completed_at: ["completedAt", textOrNull],
  rest_ends_at: ["restEndsAt", textOrNull],
};
const EXERCISE_DATA: Sent = {
  exercise_id: ["exerciseId", text],
  target_sets: ["targetSets", numOrNull],
  target_reps_min: ["repsMin", numOrNull],
  target_reps_max: ["repsMax", numOrNull],
  target_weight_kg: ["targetWeight", numOrNull],
  target_rir: ["targetRir", numOrNull],
  target_rpe: ["targetRpe", numOrNull],
  rest_seconds: ["restSeconds", num],
  notes: ["notes", text],
};

/**
 * El servidor toma un campo que falta por «vacío» y borraría lo guardado: los datos
 * tienen que ir completos y, si la fila está apuntada al lado, ser los suyos.
 */
function carries(fields: Sent, data: Fields, row: unknown, id: unknown) {
  if (row != null && (!isObject(row) || row.id !== id)) return false;
  return Object.entries(fields).every(
    ([key, [field, valid]]) =>
      valid(data[key]) && (row == null || data[key] === (row as Fields)[field]),
  );
}

/** Lo que cada tipo necesita en `data` para no romper la pantalla ni borrar de más. */
const DATA: Record<Change["kind"], (data: Fields, item: Fields) => boolean> = {
  set: (data, { set, id }) => carries(SET_DATA, data, set, id),
  // La app nunca manda datos con un borrado de serie: si los trae, no es lo que dice.
  set_delete: (data) => Object.keys(data).length === 0,
  exercise: (data, { exercise, id }) => carries(EXERCISE_DATA, data, exercise, id),
  // Una versión conocida ilegible dejaría borrar series que no se han visto.
  exercise_delete: (data) =>
    Object.keys(data).every((key) => /^known_(versions|ops|sets)$/.test(key)) &&
    optionalList(data.known_ops) &&
    (data.known_versions === undefined ||
      (isObject(data.known_versions) && Object.values(data.known_versions).every(num))),
  order: (data) => isTextList(data.ids) && optionalList(data.previous),
  notes: (data) => text(data.notes) && (data.previous === undefined || text(data.previous)),
};

/**
 * Se comprueba entrada por entrada, al leer del dispositivo y otra vez en el servidor.
 * La que no vale se aparta entera (no se borra) y las demás siguen. Se aceptan las
 * formas de versiones anteriores.
 */
export function isChange(item: unknown): item is Change {
  if (!isObject(item) || !are(item, "string", ["kind", "id", "op"])) return false;
  const { kind, base, prior, data, set, exercise, exerciseRowId } = item;
  return (
    Object.hasOwn(DATA, kind as string) &&
    typeof base === "number" &&
    isTextList(prior) &&
    isObject(data) &&
    (set == null || isSetRow(set)) &&
    (kind === "exercise" ? isExerciseRow(exercise) : exercise == null || isExerciseRow(exercise)) &&
    (exerciseRowId === undefined || typeof exerciseRowId === "string") &&
    DATA[kind as Change["kind"]](data, item)
  );
}

/** null: no hay almacenamiento. "blocked": lo hay, pero no deja acceder. */
function boxOf(storage?: Storage): Storage | null | "blocked" {
  try {
    return storage ?? globalThis.localStorage ?? null;
  } catch {
    return "blocked";
  }
}

/** Aparta datos ilegibles sin pisar los que ya estuvieran apartados. */
function setAside(box: Storage, key: string, raw: string) {
  const old = box.getItem(key);
  if (!old?.includes(raw)) box.setItem(key, old ? `${old}\n${raw}` : raw);
}

function readable(raw: string) {
  let saved: unknown;
  try {
    saved = JSON.parse(raw);
  } catch {
    saved = null;
  }
  const entries = Array.isArray(saved) ? saved.filter(isChange) : [];
  return { entries, clean: Array.isArray(saved) && entries.length === saved.length };
}

/** Lo guardado. `clean` es false si parte no se ha podido leer. */
function parse(userId: string, sessionId: string, raw: string | null, box: Storage) {
  if (raw === null) return { entries: [] as Change[], clean: true };
  const { entries, clean } = readable(raw);
  if (!clean) {
    const aside = damagedKey(userId, sessionId);
    const pending = damagedInMemory.get(aside);
    try {
      if (pending !== undefined && pending !== raw) setAside(box, aside, pending);
      setAside(box, aside, raw);
      damagedInMemory.delete(aside);
      if (entries.length) box.setItem(storageKey(userId, sessionId), JSON.stringify(entries));
      else box.removeItem(storageKey(userId, sessionId));
    } catch {
      // No se ha podido apartar: no se escribe encima y se sigue avisando.
      damagedInMemory.set(
        aside,
        pending !== undefined && !pending.includes(raw) ? `${pending}\n${raw}` : raw,
      );
    }
  }
  return { entries, clean };
}

const ops = (queue: Change[]) => queue.map((c) => c.op);

/** Lo último que se supo, sin tocar el dispositivo. */
export function rememberedQueue(userId: string, sessionId: string) {
  const key = storageKey(userId, sessionId);
  return inMemory.get(key)?.queue ?? known.get(key) ?? [];
}

/**
 * Junta lo guardado con lo que solo está en memoria, sabiendo de dónde partió esto
 * (`base`). Lo guardado conserva su orden; lo que solo está aquí va detrás; lo que
 * otra pestaña ya resolvió no vuelve. Si las dos tocaron una fila, la separación va
 * delante de lo primero de aquí: lo que viene después sigue encadenado a ello. Ningún borrado de ejercicio da por vista una
 * serie que se escribió sin verlo, venga de un lado o del otro.
 */
function merge(base: Change[], disk: ReturnType<typeof parse>, mine: Change[]) {
  // El mismo op puede haber salido o recibido un conflicto desde la lectura.
  // Comparar con la base permite también corregir un conflicto que ya se vio.
  const before = new Map(base.map((c) => [c.op, c]));
  const here = new Map(mine.map((c) => [c.op, c]));
  const changed = new Map<string, Change>();
  for (const entry of disk.entries) {
    const old = before.get(entry.op);
    if (!old || JSON.stringify(old) === JSON.stringify(entry)) continue;
    const local = here.get(entry.op);
    // Si solo llegó la marca de envío, no ocultar un rechazo recibido aquí.
    const conflict = local?.conflict;
    changed.set(entry.op, !entry.conflict && conflict && conflict !== old.conflict
      ? { ...entry, conflict }
      : entry);
  }

  // Si las operaciones válidas siguen en su sitio, respetar el orden de enqueue
  // aunque parse haya apartado datos ilegibles. saveQueue exige ponerlos a salvo.
  // Si aquí se sustituyó una operación que entretanto cambió, conservar ambas.
  if (
    disk.entries.length === base.length &&
    disk.entries.every((c, i) => c.op === base[i].op) &&
    [...changed.keys()].every((op) => here.has(op))
  ) {
    return changed.size ? mine.map((c) => changed.get(c.op) ?? c) : mine;
  }

  // Una entrada que aquí ya se resolvió no vuelve porque otra instancia solo la marcara
  // como enviada; sí vuelve si cambió de verdad (por ejemplo, con un conflicto).
  const withoutMark = (c: Change) => JSON.stringify({ ...c, sent: undefined });
  const keepDisk = (c: Change) =>
    !before.has(c.op) ||
    (changed.has(c.op) && withoutMark(before.get(c.op)!) !== withoutMark(c));
  const there = new Set(ops(disk.entries));
  const foreign = disk.entries.filter((c) => !here.has(c.op) && keepDisk(c));
  // Con datos ilegibles, que falte no demuestra que se resolviera.
  const added = mine.filter((c) => !there.has(c.op) && !(disk.clean && before.has(c.op)));
  const rows = new Set(foreign.map(keyOf));
  const unaware = (removal: Change, others: Change[]) =>
    removal.kind === "exercise_delete" && others.some((c) => belongsTo(c, removal.id));
  const apart = (c: Change) => ({ ...c, apart: true });

  const stored = disk.entries
    .filter((c) => here.has(c.op) || keepDisk(c))
    .map((c) => {
      const local = here.get(c.op);
      if (local) return changed.get(c.op) ?? local;
      return unaware(c, added) ? apart(c) : c;
    });
  const rest = added.map((c) => {
    const first = rows.delete(keyOf(c));
    return first || unaware(c, foreign) ? apart(c) : c;
  });
  return [...stored, ...rest];
}

/**
 * La cola, o null si no se ha podido leer. Un fallo no es una cola vacía: con null no
 * se apunta, no se envía ni se da por guardado.
 */
export function readQueue(userId: string, sessionId: string, storage?: Storage): Change[] | null {
  const key = storageKey(userId, sessionId);
  const memory = inMemory.get(key);
  const box = boxOf(storage);
  if (box === "blocked") return null;
  if (!box) return memory?.queue ?? [];

  let raw: string | null;
  try {
    raw = box.getItem(key);
  } catch {
    return null;
  }
  const disk = parse(userId, sessionId, raw, box);
  known.set(key, disk.entries);
  if (!memory) return disk.entries;
  const queue = merge(memory.base, disk, memory.queue);
  inMemory.set(key, { queue, base: disk.entries });
  return queue;
}

/** Como `readQueue`, pero con lo último que se supo si ahora no se puede leer. */
export function loadQueue(userId: string, sessionId: string, storage?: Storage): Change[] {
  return readQueue(userId, sessionId, storage) ?? rememberedQueue(userId, sessionId);
}

/** Devuelve false si el navegador no deja guardar (modo privado, sin espacio). */
export function saveQueue(userId: string, sessionId: string, queue: Change[], storage?: Storage) {
  const key = storageKey(userId, sessionId);
  const aside = damagedKey(userId, sessionId);
  const box = boxOf(storage);
  let next = queue;
  let base = inMemory.get(key)?.base ?? known.get(key) ?? [];
  if (box && box !== "blocked") {
    try {
      // Sin poder leer no se escribe: se pisaría lo que no se ha visto.
      const disk = parse(userId, sessionId, box.getItem(key), box);
      next = merge(base, disk, queue);
      base = disk.entries;
      // Ni encima de datos ilegibles que aún no están a salvo.
      const damaged = damagedInMemory.get(aside);
      if (damaged !== undefined) {
        setAside(box, aside, damaged);
        damagedInMemory.delete(aside);
      }
      if (next.length) box.setItem(key, JSON.stringify(next));
      else box.removeItem(key);
      inMemory.delete(key);
      known.set(key, next);
      return true;
    } catch {
      // Queda en memoria.
    }
  }
  inMemory.set(key, { queue: next, base });
  return false;
}

/**
 * Quita entradas solo si así queda: un descarte que volvería al recargar no es un
 * descarte. Si no se puede, no cambia nada (tampoco en memoria) y devuelve false.
 */
export function removeStored(
  userId: string,
  sessionId: string,
  remove: (queue: Change[]) => Change[],
  storage?: Storage,
) {
  const key = storageKey(userId, sessionId);
  const queue = readQueue(userId, sessionId, storage);
  if (queue === null) return false;
  const next = remove(queue);
  const memory = inMemory.get(key);
  if (saveQueue(userId, sessionId, next, storage)) return true;

  // No se ha escrito. Solo vale si se puede mirar el dispositivo y no queda en él nada
  // de esas filas que pueda volver: lo quitado vivía únicamente en esta pestaña.
  const kept = new Set(ops(next));
  const rows = new Set(queue.filter((c) => !kept.has(c.op)).map(keyOf));
  const box = boxOf(storage);
  if (box && box !== "blocked") {
    try {
      const raw = box.getItem(key);
      const back = raw === null ? [] : readable(raw).entries;
      if (!back.some((c) => rows.has(keyOf(c)) && !kept.has(c.op))) return true;
    } catch {
      // Sin poder comprobarlo, no se da por hecho.
    }
  } else if (box === null && !known.has(key) && rows.size > 0) {
    // Nunca ha habido dispositivo del que pudiera volver.
    return true;
  }
  if (memory) inMemory.set(key, memory);
  else inMemory.delete(key);
  return false;
}

/** Esta cola tiene algo que el navegador no ha dejado escribir. */
export const onlyHere = (userId: string, sessionId: string) =>
  inMemory.has(storageKey(userId, sessionId));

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
    .reduce((sum, [, memory]) => sum + memory.queue.length, 0);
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

/** Devuelve false si los datos ilegibles siguen en el dispositivo. */
export function discardDamaged(userId: string, sessionId: string, storage?: Storage) {
  const key = damagedKey(userId, sessionId);
  try {
    const box = storage ?? localStorage;
    // No se pudieron apartar: siguen también dentro de lo pendiente.
    if (damagedInMemory.has(key)) {
      const main = storageKey(userId, sessionId);
      const raw = box.getItem(main);
      const entries = raw === null ? [] : readable(raw).entries;
      if (entries.length) box.setItem(main, JSON.stringify(entries));
      else box.removeItem(main);
    }
    box.removeItem(key);
  } catch {
    return false;
  }
  damagedInMemory.delete(key);
  return true;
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
  for (const map of [inMemory, known, damagedInMemory]) {
    for (const key of map.keys()) {
      if (key.startsWith(`${PREFIX}${userId}:`) || key.startsWith(`${DAMAGED}${userId}:`)) {
        map.delete(key);
      }
    }
  }
}

/** El turno que tiene la pestaña en la que se está apuntando ese entrenamiento. */
export const lockName = (sessionId: string) => `gympro:entreno:${sessionId}`;

/**
 * Borra lo pendiente de un entrenamiento, salvo que alguna pestaña lo tenga abierto o
 * que `allowed` diga que ya no toca: entonces devuelve false. "not_saved": el
 * dispositivo no ha dejado borrarlo y sigue todo. Sin bloqueos del navegador ninguna
 * pestaña puede estar apuntando.
 */
export async function discardPending(
  userId: string,
  sessionId: string,
  locks: LockManager | undefined = globalThis.navigator?.locks,
  storage?: Storage,
  allowed: () => boolean = () => true,
): Promise<boolean | "not_saved"> {
  const discard = () => {
    // Se mira al borrar, no antes: puede haber habido una espera.
    if (!allowed()) return false;
    // Solo se descarta lo que se ha podido leer.
    if (readQueue(userId, sessionId, storage) === null) return false;
    return removeStored(userId, sessionId, () => [], storage) || "not_saved";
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
