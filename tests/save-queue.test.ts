// Entrega 1b: no perder ni pisar lo pendiente. Lógica de la cola y de los conflictos,
// sin navegador y con datos inventados.
import { afterEach, describe, expect, it, vi } from "vitest";
import { conflictValues, describePending, mineResolution } from "@/features/workouts/conflicts";
import {
  acknowledge,
  applyQueue,
  damagedQueue,
  discardChange,
  discardDamaged,
  discardPending,
  removeStored,
  enqueue,
  isChange,
  loadQueue,
  nextToSend,
  readQueue,
  reject,
  restore,
  saveQueue,
  type Change,
} from "@/features/workouts/queue";
import type { ExerciseRow, SetRow, Workout } from "@/features/workouts/types";

function box() {
  const data = new Map<string, string>();
  const fail = { read: false, write: null as null | ((key: string) => boolean) };
  const storage = {
    get length() {
      return data.size;
    },
    key: (i: number) => [...data.keys()][i] ?? null,
    getItem: (key: string) => {
      if (fail.read) throw new Error("lectura");
      return data.get(key) ?? null;
    },
    setItem: (key: string, value: string) => {
      if (fail.write?.(key)) throw new Error("QuotaExceededError");
      data.set(key, value);
    },
    removeItem: (key: string) => {
      if (fail.write?.(key)) throw new Error("bloqueado");
      data.delete(key);
    },
  } as unknown as Storage;
  return { data, fail, storage };
}

const set = (id: string, extra: Partial<SetRow> = {}): SetRow => ({
  id,
  exerciseRowId: "ej",
  position: 0,
  weight: 60,
  reps: 8,
  rir: null,
  rpe: null,
  warmup: false,
  completed: true,
  completedAt: null,
  restEndsAt: null,
  version: 1,
  ...extra,
});
const exercise = (id: string, extra: Partial<ExerciseRow> = {}): ExerciseRow => ({
  id,
  exerciseId: "press",
  name: "Press",
  loadType: "external",
  position: 0,
  targetSets: 3,
  repsMin: 8,
  repsMax: 10,
  targetWeight: 60,
  targetRir: null,
  targetRpe: null,
  restSeconds: 90,
  notes: "",
  version: 1,
  ...extra,
});
const dataOfSet = (row: SetRow) => ({
  session_exercise_id: row.exerciseRowId,
  weight_kg: row.weight,
  reps: row.reps,
  rir: row.rir,
  rpe: row.rpe,
  is_warmup: row.warmup,
  is_completed: row.completed,
  completed_at: row.completedAt,
  rest_ends_at: row.restEndsAt,
});
const dataOfExercise = (row: ExerciseRow) => ({
  exercise_id: row.exerciseId,
  target_sets: row.targetSets,
  target_reps_min: row.repsMin,
  target_reps_max: row.repsMax,
  target_weight_kg: row.targetWeight,
  target_rir: row.targetRir,
  target_rpe: row.targetRpe,
  rest_seconds: row.restSeconds,
  notes: row.notes,
});
/** Como la app: los datos salen de la fila apuntada al lado. */
const change = (op: string, extra: Partial<Change> = {}): Change => {
  const entry: Change = {
    kind: "set",
    id: "s1",
    op,
    base: 1,
    prior: [],
    data: {},
    set: set(extra.id ?? "s1"),
    ...extra,
  };
  if ("data" in extra) return entry;
  if (entry.kind === "set") return { ...entry, data: dataOfSet(entry.set ?? set(entry.id)) };
  if (entry.kind === "exercise" && entry.exercise) {
    return { ...entry, data: dataOfExercise(entry.exercise) };
  }
  return entry;
};
const setDelete = (op: string, extra: Partial<Change> = {}) =>
  change(op, { kind: "set_delete", set: undefined, exerciseRowId: "ej", ...extra });
const newExercise = (op: string, extra: Partial<Change> = {}) =>
  change(op, {
    kind: "exercise",
    id: "ej",
    base: 0,
    set: undefined,
    exercise: exercise("ej", { version: 0 }),
    ...extra,
  });
const removal = (op: string, extra: Partial<Change> = {}) =>
  change(op, {
    kind: "exercise_delete",
    id: "ej",
    set: undefined,
    data: { known_versions: { s1: 1 }, known_ops: [] },
    ...extra,
  });
const notes = (op: string, text: string, previous: string, extra: Partial<Change> = {}) =>
  change(op, { kind: "notes", id: "s", base: 0, set: undefined, data: { notes: text, previous }, ...extra });
const order = (op: string, ids: string[], previous: string[], extra: Partial<Change> = {}) =>
  change(op, { kind: "order", id: "s", base: 0, set: undefined, data: { ids, previous }, ...extra });
const ops = (queue: Change[]) => queue.map((c) => c.op);

const server = (extra: Partial<Workout> = {}, status = "active"): Workout => ({
  session: {
    id: "s",
    name: "x",
    status: status as Workout["session"]["status"],
    startedAt: "2026-12-01T10:00:00Z",
    endedAt: null,
    pausedAt: null,
    pausedSeconds: 0,
    notes: "",
  },
  exercises: [exercise("ej")],
  sets: [set("s1", { version: 4, weight: 100 })],
  ...extra,
});
const uuid = () => "nuevo-id";

describe("un solo envío sin resolver por fila (reglas 3 y 5)", () => {
  it("lo que ya salió no se cambia: lo nuevo va detrás en una segunda entrada", () => {
    const queue = enqueue([change("a", { sent: true })], change("b"));
    expect(ops(queue)).toEqual(["a", "b"]);
    expect(queue[0]).toEqual(change("a", { sent: true }));
    expect(queue[1]).toMatchObject({ base: 1, prior: [] });
    expect(queue[1].sent).toBeUndefined();
  });

  it("la segunda se sigue editando: nunca hay más de dos con la página abierta", () => {
    let queue = enqueue([change("a", { sent: true })], change("b"));
    queue = enqueue(queue, change("c", { base: 9 }));
    expect(ops(queue)).toEqual(["a", "c"]);
    expect(queue[1]).toMatchObject({ base: 1, prior: [] });
  });

  it("lo que aún no salió se sigue juntando en una sola", () => {
    const queue = enqueue(enqueue([], change("a")), change("b", { base: 9 }));
    expect(ops(queue)).toEqual(["b"]);
    expect(queue[0]).toMatchObject({ base: 1, prior: [] });
  });

  it("la segunda no sale hasta que la primera tiene respuesta", () => {
    const queue = enqueue([change("a", { sent: true })], change("b"));
    expect(nextToSend(queue)?.op).toBe("a");
  });

  it("confirmar la primera conserva la segunda y solo cambia su base y antecedentes", () => {
    const queue = enqueue([change("a", { sent: true })], change("b", { set: set("s1", { reps: 12 }) }));
    const left = acknowledge(queue, queue[0], 2);
    expect(left).toEqual([{ ...queue[1], base: 2, prior: [] }]);
  });

  it("N8: una confirmación atrasada, de una orden que ya no está, no toca nada", () => {
    const queue = [notes("x2", "X", "", { prior: ["y"] })];
    expect(acknowledge(queue, notes("x", "X", ""))).toEqual(queue);
  });

  it("notas: la segunda parte de lo que se confirmó", () => {
    const queue = enqueue([notes("a", "uno", "", { sent: true })], notes("b", "dos", "uno"));
    expect(queue[1].data).toEqual({ notes: "dos", previous: "" });
    expect(acknowledge(queue, queue[0])[0].data).toEqual({ notes: "dos", previous: "uno" });
  });

  it("si la primera choca, queda una sola en conflicto con lo último escrito", () => {
    const queue = enqueue([change("a", { sent: true })], change("b", { set: set("s1", { reps: 12 }) }));
    const left = reject(queue, queue[0], "changed");
    expect(ops(left)).toEqual(["b"]);
    expect(left[0]).toMatchObject({ conflict: "changed", base: 1, prior: ["a"], data: { reps: 12 } });
  });

  it("si lo último fue un borrado, el conflicto enseña el borrado", () => {
    const queue = enqueue([change("a", { sent: true })], setDelete("b"));
    const left = reject(queue, queue[0], "changed");
    expect(left.map((c) => [c.kind, c.conflict])).toEqual([["set_delete", "changed"]]);
  });

  it("si la primera no es válida, sale la segunda en su lugar", () => {
    const queue = enqueue([change("a", { sent: true, base: 0 })], change("b", { base: 0 }));
    for (const reason of [null, "weight_required"]) {
      const left = reject(queue, queue[0], reason);
      expect(ops(left)).toEqual(["b"]);
      expect(left[0].conflict).toBeUndefined();
      expect(nextToSend(left)?.op).toBe("b");
    }
  });

  it("un alta de ejercicio no válida que ya se quería quitar no deja nada atascado", () => {
    let queue = [newExercise("e", { sent: true }), change("a", { sent: true, base: 0 })];
    queue = enqueue(queue, removal("x", { base: 0 }));
    expect(reject(queue, queue[0], null)).toEqual([]);
  });

  it("si es la única y no es válida, se queda y se puede descartar", () => {
    const left = reject([change("a", { sent: true })], change("a"), null);
    expect(left).toEqual([change("a", { sent: false })]);
  });

  it("si se sigue escribiendo tras un conflicto, se ve lo último", () => {
    const queue = enqueue([change("a", { sent: true, conflict: "changed" })], change("b"));
    expect(ops(queue)).toEqual(["b"]);
    expect(queue[0]).toMatchObject({ conflict: "changed", prior: ["a"] });
  });
});

describe("varias entradas de una fila tras recargar", () => {
  const chain = () => [
    change("e1", { sent: true }),
    change("e2", { sent: true, set: set("s1", { reps: 10 }), prior: ["p2"] }),
    change("e3", { set: set("s1", { reps: 12 }) }),
  ];

  it("si la primera choca, queda una sola con lo último que se quiso", () => {
    const left = reject(chain(), chain()[0], "deleted");
    expect(left.map((c) => [c.op, c.conflict, c.data.reps])).toEqual([["e3", "deleted", 12]]);
    expect(left[0].prior).toEqual(["e1", "p2", "e2"]);
  });

  it("si la primera no es válida, las demás salen en orden", () => {
    const left = reject(chain(), chain()[0], null);
    expect(ops(left)).toEqual(["e2", "e3"]);
    expect(nextToSend(left)?.op).toBe("e2");
  });

  it("que el entrenamiento se cerrara no demuestra que el ejercicio no entrara", () => {
    let queue = [newExercise("e", { sent: true }), change("a", { sent: true, base: 0 })];
    queue = enqueue(queue, removal("x", { base: 0 }));
    const left = reject(queue, queue[0], "session_closed");
    expect(left.map((c) => [c.op, c.conflict])).toEqual([
      ["a", undefined],
      ["x", "session_closed"],
    ]);
  });

  it("corregir una serie rechazada por falta de peso la vuelve a enviar", () => {
    const rejected = change("a", { sent: true, conflict: "weight_required" });
    for (const fix of [change("b"), setDelete("b")]) {
      const queue = enqueue([rejected], fix);
      expect(queue).toHaveLength(1);
      expect(queue[0].conflict).toBeUndefined();
      expect(nextToSend(queue)?.op).toBe("b");
    }
  });

  it("antes de quitar un ejercicio se enseña todo lo que se va a borrar", () => {
    const saved = server({ exercises: [exercise("ej", { notes: "banco 3", targetWeight: 72.5 })] });
    const card = conflictValues(removal("x", { conflict: "changed" }), saved, saved);
    expect(card.saved).toContain("banco 3");
    expect(card.saved).toContain("72,5");
    expect(card.saved).toContain("100 kg");
  });
});

describe("descartar (P7, N5)", () => {
  const options = change("o", {
    kind: "exercise",
    id: "ej",
    set: undefined,
    exercise: exercise("ej"),
    conflict: "changed",
  });
  const sets = ["s1", "s2"].map((id) => change(`op-${id}`, { id, base: 0, set: set(id) }));

  it("P7: descartar las opciones de un ejercicio no toca sus series", () => {
    expect(ops(discardChange([options, ...sets], "o"))).toEqual(["op-s1", "op-s2"]);
  });

  it("descartar el alta de un ejercicio lo quita con sus series", () => {
    const rejected = newExercise("e", { conflict: "session_closed" });
    expect(discardChange([rejected, ...sets], "e")).toEqual([]);
  });

  it("N5: lo enviado sin respuesta no se descarta", () => {
    const queue = [change("a", { sent: true })];
    expect(discardChange(queue, "a")).toEqual(queue);
  });

  it("lo que nunca salió o ya tiene respuesta sí", () => {
    expect(discardChange([change("a")], "a")).toEqual([]);
    expect(discardChange([change("a", { sent: true, conflict: "changed" })], "a")).toEqual([]);
    expect(discardChange([change("a", { sent: false })], "a")).toEqual([]);
  });
});

describe("quitar un ejercicio (regla 4)", () => {
  it("si seguro que nunca salió, se quita con sus series", () => {
    const local = [newExercise("e"), change("a", { base: 0 }), order("o", ["ej", "otro"], ["otro"])];
    const queue = enqueue(local, removal("x", { base: 0 }));
    expect(ops(queue)).toEqual(["o"]);
    expect(queue[0].data).toEqual({ ids: ["otro"], previous: ["otro"] });
  });

  it("P7b: si pudo salir, no se borra nada: el borrado va detrás y declara sus series", () => {
    const queue = enqueue(
      [newExercise("e", { sent: true }), change("a", { base: 0, prior: ["z"] })],
      removal("x", { base: 0 }),
    );
    expect(ops(queue)).toEqual(["e", "a", "x"]);
    expect(queue[2].data.known_ops).toEqual(["z", "a"]);
  });

  it("el borrado no se envía mientras quede una serie suya, ni aunque esté en conflicto", () => {
    const pending = [change("a", { conflict: "changed", sent: true })];
    const queue = enqueue(pending, removal("x"));
    expect(ops(queue)).toEqual(["a", "x"]);
    expect(nextToSend(queue)).toBeUndefined();
    expect(nextToSend(discardChange(queue, "a"))?.op).toBe("x");
  });

  it("espera las altas, las series y los borrados en orden, sin atascarse", () => {
    let queue = enqueue([change("a", { sent: true }), setDelete("d", { id: "s2" })], removal("x"));
    const sentOrder: string[] = [];
    for (let next = nextToSend(queue); next; next = nextToSend(queue)) {
      sentOrder.push(next.op);
      queue = acknowledge(queue, next, 2);
    }
    expect(sentOrder).toEqual(["a", "d", "x"]);
    expect(queue).toEqual([]);
  });

  it("un borrado de serie antiguo, que no dice de qué ejercicio es, también se espera", () => {
    const old = setDelete("d", { id: "s2", exerciseRowId: undefined });
    const queue = enqueue([change("a", { kind: "notes", id: "s" }), old], removal("x"));
    expect(nextToSend(queue.filter((c) => c.op !== "a"))?.op).toBe("d");
    expect(nextToSend([removal("x"), old])?.op).toBe("d");
  });

  it("al confirmar una serie, el borrado la reconoce como propia", () => {
    let queue = enqueue([change("a", { conflict: "changed" })], removal("x"));
    queue = queue.map((c) => (c.op === "a" ? { ...c, op: "a2", conflict: undefined } : c));
    queue = acknowledge(queue, queue[0], 5);
    expect(queue[0].data.known_ops).toEqual(["a", "a2"]);
  });

  it("el borrado de una serie guarda de qué ejercicio era", () => {
    const queue = enqueue([change("a")], setDelete("d", { exerciseRowId: undefined }));
    expect(queue[0].exerciseRowId).toBe("ej");
  });
});

describe("leer no es adivinar (P1, P2, P3)", () => {
  const key = (user: string) => `gympro:pendiente:${user}:s`;
  const stored = (data: Map<string, string>, user: string) =>
    (JSON.parse(data.get(key(user)) ?? "[]") as Change[]).map((c) => c.op);

  it("P2: un fallo de lectura no es una cola vacía y no se escribe encima", () => {
    const { data, fail, storage } = box();
    saveQueue("p2", "s", [change("serie-1")], storage);
    fail.read = true;
    expect(readQueue("p2", "s", storage)).toBeNull();
    expect(loadQueue("p2", "s", storage)).toHaveLength(1);
    expect(saveQueue("p2", "s", [change("serie-2", { id: "s2" })], storage)).toBe(false);
    expect(stored(data, "p2")).toEqual(["serie-1"]);
  });

  it("P2: lo que se apuntó sin poder leer se suma a lo guardado, sin perder nada", () => {
    const { data, fail, storage } = box();
    data.set(key("p2b"), JSON.stringify([change("guardada")]));
    fail.read = true;
    saveQueue("p2b", "s", [change("nueva", { id: "s2" })], storage);
    fail.read = false;
    expect(ops(readQueue("p2b", "s", storage)!)).toEqual(["guardada", "nueva"]);
    saveQueue("p2b", "s", readQueue("p2b", "s", storage)!, storage);
    expect(stored(data, "p2b")).toEqual(["guardada", "nueva"]);
  });

  it("P3: una cola solo en memoria no pisa lo que escribió otra pestaña", () => {
    const { data, fail, storage } = box();
    fail.write = () => true;
    saveQueue("p3", "s", [change("memoria")], storage);
    fail.write = null;
    data.set(key("p3"), JSON.stringify([change("otra-pestana", { id: "s2" })]));
    saveQueue("p3", "s", loadQueue("p3", "s", storage), storage);
    expect(stored(data, "p3")).toEqual(["otra-pestana", "memoria"]);
  });

  /** Esta pestaña solo pudo guardar en memoria `mine`; otra escribió `theirs`. */
  const both = (user: string, mine: Change[], theirs: Change[]) => {
    const { data, fail, storage } = box();
    fail.write = () => true;
    saveQueue(user, "s", mine, storage);
    fail.write = null;
    data.set(key(user), JSON.stringify(theirs));
    return { data, fail, storage, queue: loadQueue(user, "s", storage) };
  };

  it("dos ediciones hechas sin verse: confirmar una no aplica la otra por encima", () => {
    const { queue } = both(
      "b2",
      [change("once", { sent: true, set: set("s1", { reps: 11 }) })],
      [change("quince", { sent: true, set: set("s1", { reps: 15 }) })],
    );
    expect(ops(queue)).toEqual(["quince", "once"]);
    expect(queue.every((c) => !c.conflict)).toBe(true);
    const left = acknowledge(queue, nextToSend(queue)!, 2);
    // Sale sobre la versión que ella vio: el servidor preguntará.
    expect(left).toEqual([expect.objectContaining({ op: "once", base: 1 })]);
  });

  it("notas escritas sin verse: su valor de partida no se reescribe", () => {
    const { queue } = both("b2n", [notes("m", "mías", "antes")], [notes("t", "suyas", "antes")]);
    const left = acknowledge(queue, queue[0]);
    expect(left[0].data.previous).toBe("antes");
  });

  it("si la de delante choca, la escrita sin verla no se junta con ella", () => {
    const { queue } = both("b2r", [change("mia")], [change("suya", { sent: true })]);
    const left = reject(queue, queue[0], "changed");
    expect(left.map((c) => [c.op, c.conflict, c.prior])).toEqual([
      ["suya", "changed", []],
      ["mia", undefined, []],
    ]);
  });

  it("descartar unas opciones no alcanza al alta que ya pudo salir ni a sus series", () => {
    const { queue } = both(
      "b4",
      [newExercise("opciones", { exercise: exercise("ej", { version: 0, restSeconds: 60 }) })],
      [newExercise("alta", { sent: true }), change("serie", { sent: true, base: 0 })],
    );
    expect(ops(queue)).toEqual(["alta", "serie", "opciones"]);
    expect(ops(discardChange(queue, "opciones"))).toEqual(["alta", "serie"]);
  });

  it("quitar un ejercicio no da por vistas las series que apuntó otra pestaña", () => {
    const { queue } = both(
      "del",
      [removal("quitar")],
      [change("serie", { sent: true, base: 0 })],
    );
    const left = acknowledge(queue, nextToSend(queue)!, 1);
    expect(left[0].data.known_ops).toEqual([]);
  });

  it("el borrado de otra pestaña no da por vista una serie que solo estaba aquí", () => {
    const { queue } = both(
      "t1",
      [change("serie", { sent: true, base: 0, id: "s2", set: set("s2") })],
      [removal("quitar", { sent: true })],
    );
    // La serie sale primero y el borrado sigue sin conocerla: el servidor preguntará.
    expect(nextToSend(queue)?.op).toBe("serie");
    const left = acknowledge(queue, nextToSend(queue)!, 1);
    expect(left.map((c) => [c.op, c.data.known_ops])).toEqual([["quitar", []]]);
  });

  it("lo que hay en los dos sitios conserva el orden guardado: alta antes que borrado", () => {
    const create = change("alta", { base: 0, sent: true });
    const { queue } = both(
      "t2",
      [create, notes("n", "unas notas", "")],
      [create, setDelete("borrar", { base: 0, sent: true, exerciseRowId: "ej" })],
    );
    expect(ops(queue)).toEqual(["alta", "borrar", "n"]);
    expect(nextToSend(queue)?.op).toBe("alta");
    // El borrado se escribió sobre el alta: toma la versión confirmada.
    expect(acknowledge(queue, queue[0], 1)[0]).toMatchObject({ op: "borrar", base: 1 });
  });

  it("dos correcciones propias seguidas siguen siendo una sola decisión", () => {
    const { queue } = both(
      "t4",
      [
        change("diez", { sent: true, set: set("s1", { reps: 10 }) }),
        change("doce", { set: set("s1", { reps: 12 }) }),
      ],
      [setDelete("borrar", { sent: true })],
    );
    let left = acknowledge(queue, nextToSend(queue)!);
    left = reject(left, nextToSend(left)!, "deleted");
    expect(left.map((c) => [c.op, c.conflict, c.data.reps])).toEqual([["doce", "deleted", 12]]);
  });

  it("lo que otra pestaña ya resolvió no vuelve desde la memoria", () => {
    const { data, fail, storage } = box();
    saveQueue("res", "s", [change("a")], storage);
    fail.write = () => true;
    saveQueue("res", "s", [change("a"), notes("n", "nuevas", "")], storage);
    fail.write = null;
    data.delete(key("res"));
    expect(ops(loadQueue("res", "s", storage))).toEqual(["n"]);
  });

  it("lo confirmado aquí no reaparece porque otra instancia lo marque como enviado", () => {
    const { data, fail, storage } = box();
    saveQueue("res2", "s", [change("a")], storage);
    fail.write = () => true;
    saveQueue("res2", "s", [change("a"), notes("n", "nuevas", "")], storage);
    // El servidor confirmó «a»: aquí se quita, aunque el disco no deje escribir.
    saveQueue("res2", "s", [notes("n", "nuevas", "")], storage);
    fail.write = null;
    // Otra instancia, que aún la tenía, la marca como enviada.
    data.set(key("res2"), JSON.stringify([change("a", { sent: true })]));
    expect(ops(loadQueue("res2", "s", storage))).toEqual(["n"]);
  });

  it("un conflicto que otra instancia recibió sobre algo ya resuelto aquí sí se conserva", () => {
    const { data, fail, storage } = box();
    saveQueue("res3", "s", [change("a")], storage);
    fail.write = () => true;
    saveQueue("res3", "s", [change("a"), notes("n", "nuevas", "")], storage);
    saveQueue("res3", "s", [notes("n", "nuevas", "")], storage);
    fail.write = null;
    data.set(key("res3"), JSON.stringify([change("a", { sent: true, conflict: "changed" })]));
    expect(ops(loadQueue("res3", "s", storage))).toEqual(["a", "n"]);
  });

  it("no se escribe encima de cambios guardados que esta página nunca ha visto", () => {
    const { data, storage } = box();
    data.set(key("nv"), JSON.stringify([notes("n", "guardadas", "")]));
    saveQueue("nv", "s", [change("serie")], storage);
    expect(stored(data, "nv")).toEqual(["n", "serie"]);
  });

  it("un acceso bloqueado al almacenamiento es una lectura fallida, no una cola vacía", () => {
    Object.defineProperty(globalThis, "localStorage", {
      configurable: true,
      get() {
        throw new Error("SecurityError");
      },
    });
    try {
      expect(readQueue("sin-acceso", "s")).toBeNull();
    } finally {
      delete (globalThis as { localStorage?: Storage }).localStorage;
    }
  });

  it("con el almacenamiento lleno, lo confirmado no vuelve a aparecer", () => {
    const { fail, storage } = box();
    saveQueue("p3c", "s", [change("a")], storage);
    fail.write = () => true;
    saveQueue("p3c", "s", [], storage);
    expect(loadQueue("p3c", "s", storage)).toEqual([]);
  });

  it("P1: lo ilegible que no cabe aparte no se sobrescribe", () => {
    const { data, fail, storage } = box();
    data.set(key("p1"), "ilegible{");
    fail.write = (k) => k.startsWith("gympro:danada:");
    expect(readQueue("p1", "s", storage)).toEqual([]);
    expect(saveQueue("p1", "s", [change("nueva")], storage)).toBe(false);
    expect(data.get(key("p1"))).toBe("ilegible{");
    // En cuanto se puede apartar, se aparta y se sigue guardando.
    fail.write = null;
    expect(saveQueue("p1", "s", loadQueue("p1", "s", storage), storage)).toBe(true);
    expect(damagedQueue("p1", "s", storage)).toBe("ilegible{");
    expect(stored(data, "p1")).toEqual(["nueva"]);
  });

  it("P1: un segundo dato ilegible no pisa el primero apartado", () => {
    const { data, storage } = box();
    data.set(key("p1b"), "primero{");
    loadQueue("p1b", "s", storage);
    data.set(key("p1b"), "segundo{");
    loadQueue("p1b", "s", storage);
    expect(damagedQueue("p1b", "s", storage)).toContain("primero{");
    expect(damagedQueue("p1b", "s", storage)).toContain("segundo{");
  });
});

describe("resolver un conflicto (regla 5)", () => {
  const conflicted = (extra: Partial<Change> = {}) =>
    change("a", { conflict: "changed", sent: true, force: true, prior: ["z"], ...extra });

  it("«Guardar lo mío» parte de la versión que se enseña, con otra orden y sin forzar", () => {
    const next = mineResolution(conflicted(), server(), [], uuid) as Change;
    expect(next).toMatchObject({ id: "s1", base: 4, prior: [] });
    expect(next.op).not.toBe("a");
    expect([next.force, next.conflict, next.sent]).toEqual([undefined, undefined, false]);
  });

  it("no se ofrece sin haber leído el servidor", () => {
    expect(mineResolution(conflicted(), null, [], uuid)).toBeNull();
  });

  it("una serie borrada se guarda con identificador nuevo", () => {
    const next = mineResolution(conflicted(), server({ sets: [] }), [], uuid) as Change;
    expect(next).toMatchObject({ id: "nuevo-id", base: 0, set: { id: "nuevo-id", version: 0 } });
  });

  it("si su ejercicio ya no existe, se conserva y no se ofrece (entrega 3)", () => {
    const gone = server({ exercises: [], sets: [] });
    expect(mineResolution(conflicted(), gone, [], uuid)).toBeNull();
    const options = conflicted({ kind: "exercise", id: "ej", exercise: exercise("ej") });
    expect(mineResolution(options, gone, [], uuid)).toBeNull();
  });

  it("borrar lo que ya no existe no tiene nada que enviar", () => {
    expect(mineResolution(setDelete("a", { conflict: "changed" }), server({ sets: [] }), [], uuid)).toBe(
      "drop",
    );
    expect(mineResolution(removal("a"), server({ exercises: [] }), [], uuid)).toBe("drop");
  });

  it("quitar un ejercicio declara exactamente las series que se enseñan", () => {
    const next = mineResolution(removal("a", { conflict: "changed" }), server(), [], uuid) as Change;
    expect(next).toMatchObject({ base: 1, data: { known_versions: { s1: 4 }, known_ops: [] } });
  });

  it("si el entrenamiento terminó en otro sitio, va como corrección del historial", () => {
    const closed = conflicted({ conflict: "session_closed" });
    expect((mineResolution(closed, server({}, "completed"), [], uuid) as Change).history).toBe(true);
    expect((mineResolution(closed, server(), [], uuid) as Change).history).toBeUndefined();
  });

  it("cancelado, inexistente o sin peso: no se puede conservar", () => {
    for (const conflict of ["session_cancelled", "session_missing", "weight_required"]) {
      expect(mineResolution(conflicted({ conflict }), server(), [], uuid)).toBeNull();
    }
    expect(mineResolution(conflicted(), server({}, "cancelled"), [], uuid)).toBeNull();
  });

  it("notas: lo anterior es lo que se enseña", () => {
    const next = mineResolution(
      notes("a", "mías", "viejas", { conflict: "changed" }),
      server({ session: { ...server().session, notes: "del otro" } }),
      [],
      uuid,
    ) as Change;
    expect(next.data).toEqual({ notes: "mías", previous: "del otro" });
  });

  it("orden: el mío, sin los que ya no están y con los nuevos al final", () => {
    const saved = server({
      exercises: [exercise("a", { position: 0 }), exercise("b", { position: 1 }), exercise("c", { position: 2 })],
    });
    const mine = order("o", ["quitado", "b", "a"], ["a", "quitado", "b"], { conflict: "changed" });
    const next = mineResolution(mine, saved, [], uuid) as Change;
    expect(next.data).toEqual({ ids: ["b", "a", "c"], previous: ["a", "b", "c"] });
    const card = conflictValues(mine, saved, saved, []);
    expect(card.mine).toBe("Press, Press, Press");
  });

  it("N3: la tarjeta enseña el peso aunque no haya repeticiones", () => {
    const mine = change("a", { set: set("s1", { reps: null }), conflict: "changed" });
    const card = conflictValues(mine, server(), server({ sets: [set("s1", { reps: null, weight: 100 })] }));
    expect(card.mine).toContain("60");
    expect(card.saved).toContain("100");
  });

  it("N3: sin lo del servidor, las opciones se enseñan enteras", () => {
    const options = change("a", {
      kind: "exercise",
      id: "ej",
      exercise: exercise("ej", { targetWeight: 72.5 }),
      conflict: "changed",
    });
    expect(conflictValues(options, server(), null).mine).toContain("72,5");
  });
});

describe("enseñar todo lo pendiente antes de descartarlo desde «Entrenar»", () => {
  it("una línea por cambio, con su contenido", () => {
    const lines = describePending([
      newExercise("e"),
      change("a", { set: set("s1", { weight: 62.5 }) }),
      setDelete("d", { id: "s2" }),
      notes("n", "me dolió el hombro", ""),
    ]);
    expect(lines).toHaveLength(4);
    expect(lines[0].title).toContain("Press");
    expect(lines[1].mine).toContain("62,5");
    expect(lines[2].mine).toBe("Borrada");
    expect(lines[3].mine).toBe("me dolió el hombro");
  });
});

describe("colas guardadas por la versión publicada (3a20c9b)", () => {
  // Generadas ejecutando `queue.ts` de ese commit.
  const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
  const old = (n: number, weight: number, reps: number) => ({
    ...set(id(n), {
      exerciseRowId: id(1),
      weight,
      reps,
      completed: true,
      completedAt: "2026-12-11T18:00:00.000Z",
    }),
  });
  const data = (n: number, weight: number, reps: number) => dataOfSet(old(n, weight, reps));
  const published: Change[] = [
    { kind: "set", id: id(2), op: id(103), base: 1, prior: [id(102)], data: data(2, 62.5, 8), set: old(2, 62.5, 8) },
    { kind: "set_delete", id: id(3), op: id(104), base: 2, prior: [], data: {} },
    { kind: "notes", id: id(9), op: id(105), base: 0, prior: [], data: { notes: "bien", previous: "" } },
    { kind: "set", id: id(4), op: id(106), base: 1, prior: [], data: data(4, 70, 5), force: true, sent: true, set: old(4, 70, 5) },
    { kind: "set", id: id(5), op: id(107), base: 1, prior: [], data: data(5, 80, 3), conflict: "changed", sent: true, set: old(5, 80, 3) },
  ];

  it("se leen enteras y se envían en el mismo orden, salvo lo que está en conflicto", () => {
    const { data: disk, storage } = box();
    disk.set("gympro:pendiente:v:s", JSON.stringify(published));
    let queue = readQueue("v", "s", storage)!;
    expect(queue).toEqual(published);
    expect(damagedQueue("v", "s", storage)).toBeNull();
    const sent: string[] = [];
    for (let next = nextToSend(queue); next; next = nextToSend(queue)) {
      sent.push(next.op);
      queue = acknowledge(queue, next, 9);
    }
    expect(sent).toEqual([id(103), id(104), id(105), id(106)]);
    expect(ops(queue)).toEqual([id(107)]);
  });

  it("un borrado de ejercicio ya encolado se envía tal como está", () => {
    const removalOfOld: Change = {
      kind: "exercise_delete",
      id: id(1),
      op: id(202),
      base: 1,
      prior: [],
      data: { known_versions: {}, known_ops: [id(201)] },
    };
    expect(nextToSend([removalOfOld])).toEqual(removalOfOld);
  });
});

const stored = (user: string) => `gympro:pendiente:${user}:s`;
/** La cola tal como la vería la aplicación recién abierta, sin nada en memoria. */
const coldModule = async () => {
  vi.resetModules();
  return import("@/features/workouts/queue");
};
const note = (extra: Record<string, unknown> = {}) => ({
  kind: "notes",
  id: "s",
  op: "op-n",
  base: 0,
  prior: [],
  data: { notes: "x", previous: "" },
  ...extra,
});
const screen: Workout = {
  session: { id: "s", notes: "" } as Workout["session"],
  exercises: [exercise("ej"), exercise("ej2", { position: 1 })],
  sets: [set("s1")],
};

describe("D04: cada operación guardada se comprueba por separado", () => {
  const without = <T extends object>(item: T, field: keyof T) => {
    const copy = { ...item };
    delete copy[field];
    return copy;
  };
  const broken: [string, unknown][] = [
    ["datos nulos", note({ data: null })],
    ["datos en forma de lista", note({ data: [] })],
    ["tipo desconocido", note({ kind: "zzz" })],
    ["sin versión de partida", without(note(), "base")],
    ["antecedentes que no son identificadores", note({ prior: [7] })],
    ["notas sin notas", note({ data: {} })],
    ["orden sin la lista nueva", note({ kind: "order", data: { previous: ["ej", "ej2"] } })],
    ["orden con una lista que no lo es", note({ kind: "order", data: { ids: "ej" } })],
    ["orden anterior que no es una lista", note({ kind: "order", data: { ids: [], previous: 1 } })],
    ["opciones sin ejercicio", change("op-e", { kind: "exercise", set: undefined })],
    [
      "ejercicio al que le falta el peso objetivo",
      change("op-e", {
        kind: "exercise",
        set: undefined,
        exercise: without(exercise("ej"), "targetWeight") as ExerciseRow,
      }),
    ],
    ["serie sin RIR", change("op-s", { set: without(set("s1"), "rir") as SetRow })],
    ["serie con la hora en número", change("op-s", { set: set("s1", { completedAt: 5 as never }) })],
    ["serie que no es una serie", change("op-s", { set: "rota" as never })],
    [
      "quitar un ejercicio con conocidos ilegibles",
      note({ kind: "exercise_delete", data: { known_ops: 5 } }),
    ],
    ["nada", null],
  ];

  it.each(broken)("%s: se aparta sin borrarlo y lo demás sigue", (name, bad) => {
    const { data, storage } = box();
    data.set(stored(name), JSON.stringify([note({ op: "buena" }), bad]));
    const queue = loadQueue(name, "s", storage);
    expect(queue.map((c) => c.op)).toEqual(["buena"]);
    expect(damagedQueue(name, "s", storage)).toContain(JSON.stringify(bad));
    expect(() => applyQueue(screen, queue)).not.toThrow();
  });

  it("las formas de la versión publicada y de las anteriores se aceptan", () => {
    const { data, storage } = box();
    const old = [
      change("1", { set: set("s1", { weight: null, reps: null }) }),
      change("2", { kind: "set_delete", set: undefined }),
      change("3", { kind: "set_delete", set: undefined, exerciseRowId: "ej" }),
      change("4", { kind: "exercise", id: "ej", set: undefined, exercise: exercise("ej") }),
      note({ op: "5", kind: "exercise_delete", id: "ej", data: { known_sets: ["s1"] } }),
      note({ op: "6", kind: "exercise_delete", id: "ej", data: {} }),
      note({ op: "7", kind: "order", data: { ids: ["ej"] } }),
      note({ op: "8", data: { notes: "" }, sent: true, force: true, conflict: "changed" }),
      change("9", { set: undefined }),
    ];
    data.set(stored("antigua"), JSON.stringify(old));
    expect(loadQueue("antigua", "s", storage)).toHaveLength(old.length);
    expect(damagedQueue("antigua", "s", storage)).toBeNull();
  });

  it("un orden antiguo sin el anterior no revienta al quitar un ejercicio sin enviar", () => {
    const order = note({ kind: "order", data: { ids: ["nuevo", "ej"] } }) as Change;
    const added = change("alta", {
      kind: "exercise",
      id: "nuevo",
      base: 0,
      set: undefined,
      exercise: exercise("nuevo"),
    });
    const removal = change("quitar", { kind: "exercise_delete", id: "nuevo", set: undefined });
    expect(enqueue([added, order], removal).map((c) => c.data.ids)).toEqual([["ej"]]);
  });

  it("si no se puede apartar, no se escribe encima", () => {
    const { data, fail, storage } = box();
    const raw = JSON.stringify([note(), note({ data: null })]);
    data.set(stored("llena"), raw);
    fail.write = () => true;
    expect(loadQueue("llena", "s", storage)).toHaveLength(1);
    expect(saveQueue("llena", "s", [], storage)).toBe(false);
    expect(data.get(stored("llena"))).toBe(raw);
  });
});

describe("D01: volver a lo de la nube", () => {
  it("una serie de un ejercicio que está por quitar no vuelve a la lista", () => {
    const hidden: Workout = { ...screen, exercises: [exercise("ej2", { position: 1 })], sets: [] };
    const removal = change("quitar", { kind: "exercise_delete", id: "ej", set: undefined });
    expect(restore(hidden, screen, change("x", { conflict: "changed" }), [removal]).sets).toEqual([]);
  });
});

describe("D03: descartes y almacenamiento", () => {
  const free = (run: object | null) =>
    ({
      request: async (_: string, __: LockOptions, task: (lock: object | null) => unknown) =>
        task(run),
    }) as unknown as LockManager;

  it("C7: borrar lo pendiente sin poder escribir no se da por hecho", async () => {
    const { data, fail, storage } = box();
    saveQueue("c7", "s", [change("x")], storage);
    fail.write = () => true;
    expect(await discardPending("c7", "s", free({}), storage)).toBe("not_saved");
    expect(data.size).toBe(1);
    expect((await coldModule()).loadQueue("c7", "s", storage)).toHaveLength(1);
    fail.write = null;
    expect(loadQueue("c7", "s", storage)).toHaveLength(1);
  });

  it("datos ilegibles que no se pudieron apartar: al borrarlos no vuelven", async () => {
    const { data, fail, storage } = box();
    data.set(stored("d3"), JSON.stringify([note(), { basura: true }]));
    fail.write = (key) => key.startsWith("gympro:danada:");
    loadQueue("d3", "s", storage);
    fail.write = null;
    discardDamaged("d3", "s", storage);
    const cold = await coldModule();
    expect(cold.loadQueue("d3", "s", storage)).toHaveLength(1);
    expect(cold.damagedQueue("d3", "s", storage)).toBeNull();
  });
});

describe("D03-R1: el almacenamiento se bloquea a mitad de un descarte", () => {
  const real = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  afterEach(() => {
    if (real) Object.defineProperty(globalThis, "localStorage", real);
    else delete (globalThis as { localStorage?: unknown }).localStorage;
  });

  type How = "se niega el acceso" | "fallan las operaciones" | "desaparece";

  /** Un dispositivo que, tras `cut(n)`, atiende n accesos más y después ninguno. */
  function fragile(how: How) {
    const data = new Map<string, string>();
    let left = Infinity;
    const serve = () => left-- > 0;
    const op = <T>(run: () => T) => {
      if (how === "fallan las operaciones" && !serve()) throw new Error("bloqueado");
      return run();
    };
    const storage = {
      get length() {
        return data.size;
      },
      key: (i: number) => [...data.keys()][i] ?? null,
      getItem: (k: string) => op(() => data.get(k) ?? null),
      setItem: (k: string, v: string) => op(() => void data.set(k, v)),
      removeItem: (k: string) => op(() => void data.delete(k)),
    };
    Object.defineProperty(globalThis, "localStorage", {
      configurable: true,
      get() {
        if (how === "fallan las operaciones" || serve()) return storage;
        if (how === "desaparece") return undefined;
        throw new Error("SecurityError");
      },
    });
    return { data, cut: (n: number) => void (left = n) };
  }

  const rows = [change("x"), change("y", { id: "s2", set: set("s2") })];

  it.each(["se niega el acceso", "fallan las operaciones", "desaparece"] as How[])(
    "%s: en cualquier punto, o queda escrito o se conserva entero",
    (how) => {
      for (let n = 0; n <= 8; n++) {
        for (const before of [rows.slice(0, 1), rows]) {
          const user = `r1-${how}-${n}-${before.length}`;
          const device = fragile(how);
          const key = `gympro:pendiente:${user}:s`;
          device.data.set(key, JSON.stringify(before));
          device.cut(n);
          const done = removeStored(user, "s", (queue) => queue.filter((c) => c.op !== "x"));
          device.cut(Infinity);

          const expected = (done ? before.filter((c) => c.op !== "x") : before).map((c) => c.op);
          const disk = JSON.parse(device.data.get(key) ?? "[]") as Change[];
          const label = `${how}, ${n} accesos, ${before.length} cambios`;
          expect(disk.map((c) => c.op), `${label}: disco`).toEqual(expected);
          expect(loadQueue(user, "s").map((c) => c.op), `${label}: cola`).toEqual(expected);
        }
      }
    },
  );

  it("desde «Entrenar» tampoco se da por descartado sin poder comprobarlo", async () => {
    const device = fragile("se niega el acceso");
    device.data.set("gympro:pendiente:r1-entrenar:s", JSON.stringify(rows));
    device.cut(2);
    const result = await discardPending("r1-entrenar", "s", undefined);
    device.cut(Infinity);
    expect(result).not.toBe(true);
    expect(loadQueue("r1-entrenar", "s")).toHaveLength(2);
  });
});

describe("D04-R1: una operación cuyos datos borrarían algo no se envía", () => {
  const without = (item: object, field: string) =>
    Object.fromEntries(Object.entries(item).filter(([k]) => k !== field));
  const done = set("s1", { completed: true, completedAt: "2026-12-11T18:00:00.000Z" });
  const full = dataOfSet(done);
  const op = (data: unknown, extra: Partial<Change> = {}) =>
    change("mala", { set: done, data: data as Change["data"], ...extra });
  const options = dataOfExercise(exercise("ej"));
  const opEx = (data: unknown, extra: Partial<Change> = {}) =>
    newExercise("mala", { base: 1, data: data as Change["data"], ...extra });
  const gone = (data: unknown) => removal("mala", { data: data as Change["data"] });

  it.each([
    ["serie con los datos vacíos", op({})],
    ["serie sin el peso", op(without(full, "weight_kg"))],
    ["serie sin las repeticiones", op(without(full, "reps"))],
    ["serie sin «hecha»", op(without(full, "is_completed"))],
    ["serie sin la hora", op(without(full, "completed_at"))],
    ["serie con el peso escrito como texto", op({ ...full, weight_kg: "60" })],
    ["serie con «hecha» como texto", op({ ...full, is_completed: "sí" })],
    ["serie con datos vaciados que no cuadran con su fila", op({ ...full, weight_kg: null, reps: null })],
    ["serie que apunta a otra fila", op(full, { id: "s2" })],
    ["ejercicio con los datos vacíos", opEx({})],
    ["ejercicio sin las notas", opEx(without(options, "notes"))],
    ["ejercicio sin el peso objetivo", opEx(without(options, "target_weight_kg"))],
    ["ejercicio con datos que no cuadran con su fila", opEx({ ...options, target_weight_kg: null })],
    ["ejercicio que apunta a otra fila", opEx(options, { id: "otro" })],
    ["borrado de serie con datos de otra cosa", setDelete("mala", { data: full })],
    ["quitar con las versiones conocidas en texto", gone({ known_versions: "s1" })],
    ["quitar con una versión conocida vacía", gone({ known_versions: { s1: null } })],
    ["quitar con datos de otra operación", gone(options)],
    ["notas con un anterior que no es texto", notes("mala", "x", 5 as never)],
  ])("%s: se aparta sin borrarla", (name, bad) => {
    const { data, storage } = box();
    const good = notes("buena", "x", "");
    data.set(`gympro:pendiente:r1-${name}:s`, JSON.stringify([good, bad]));
    expect(loadQueue(`r1-${name}`, "s", storage).map((c) => c.op)).toEqual(["buena"]);
    expect(damagedQueue(`r1-${name}`, "s", storage)).toContain("mala");
  });

  it("un peso fuera de rango, que viajaría como «sin peso», tampoco se envía", () => {
    const { data, storage } = box();
    const raw = JSON.stringify([op(full)]).replaceAll("60", "1e999");
    data.set("gympro:pendiente:r1-infinito:s", raw);
    expect(loadQueue("r1-infinito", "s", storage)).toEqual([]);
  });

  it("lo que escribían las versiones publicadas se sigue aceptando", () => {
    const { data, storage } = box();
    const old = [
      op(full, { op: "1" }),
      op(full, { op: "2", set: undefined, force: true, conflict: "changed", sent: true }),
      setDelete("3", { data: {} }),
      opEx(options, { op: "4" }),
      gone({}),
      gone({ known_sets: ["s1"] }),
      gone({ known_versions: { s1: 4 }, known_ops: ["a"] }),
      notes("8", "x", ""),
      note({ op: "9", data: { notes: "sin anterior" } }),
      order("10", ["ej"], ["ej"]),
    ];
    data.set("gympro:pendiente:r1-antiguas:s", JSON.stringify(old));
    expect(loadQueue("r1-antiguas", "s", storage)).toHaveLength(old.length);
    expect(damagedQueue("r1-antiguas", "s", storage)).toBeNull();
  });
});

describe("D04-R1: lo que la app reescribe sigue siendo válido", () => {
  it("«Guardar lo mío», en todas sus formas", () => {
    const theirs = server();
    const without = server({ sets: [] });
    const results = [
      mineResolution(change("a", { conflict: "changed" }), theirs, [], uuid),
      mineResolution(change("b", { conflict: "deleted" }), without, [], uuid),
      mineResolution(setDelete("c", { conflict: "changed" }), theirs, [], uuid),
      mineResolution(removal("d", { conflict: "changed" }), theirs, [], uuid),
      mineResolution(newExercise("e", { conflict: "changed" }), theirs, [], uuid),
      mineResolution(notes("f", "mías", "", { conflict: "changed" }), theirs, [], uuid),
      mineResolution(order("g", ["ej"], ["ej"], { conflict: "changed" }), theirs, [], uuid),
    ];
    for (const next of results) {
      expect(next).not.toBeNull();
      expect(next === "drop" || isChange(next), JSON.stringify(next)).toBe(true);
    }
  });

  it("tras confirmar o rechazar lo de delante", () => {
    const sent = change("a", { sent: true });
    const queue = enqueue(enqueue([sent], change("b", { set: set("s1", { reps: 12 }) })), removal("c"));
    for (const next of [acknowledge(queue, sent, 2), reject(queue, sent, null)]) {
      expect(next.every(isChange), JSON.stringify(next)).toBe(true);
    }
  });
});
