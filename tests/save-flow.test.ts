// Entrega 1b sobre la lógica real de `useWorkout` y los componentes, con React sustituido
// por lo mínimo (sin navegador) y el servidor simulado. Datos inventados.
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Change } from "@/features/workouts/queue";
import type { ExerciseRow, SetRow, Workout } from "@/features/workouts/types";

const react = vi.hoisted(() => ({
  slots: [] as unknown[],
  next: 0,
  effects: [] as (() => unknown)[],
}));
vi.mock("react", async (original) => ({
  ...(await original<typeof import("react")>()),
  useState(initial: unknown) {
    const at = react.next++;
    if (!(at in react.slots)) {
      react.slots[at] = typeof initial === "function" ? (initial as () => unknown)() : initial;
    }
    const set = (value: unknown) => {
      react.slots[at] =
        typeof value === "function" ? (value as (v: unknown) => unknown)(react.slots[at]) : value;
    };
    return [react.slots[at], set];
  },
  useRef(initial: unknown) {
    const at = react.next++;
    if (!(at in react.slots)) react.slots[at] = { current: initial };
    return react.slots[at];
  },
  useCallback: (fn: unknown) => fn,
  useEffect: (effect: () => unknown) => void react.effects.push(effect),
}));
vi.mock("@/features/workouts/tab-lock", () => ({
  useTabLock: () => ({ state: "mine", mine: { current: true } }),
}));
const server = vi.hoisted(() => ({
  saveChange: vi.fn(),
  loadWorkout: vi.fn(),
  findWorkout: vi.fn(),
}));
vi.mock("@/features/workouts/actions", () => server);
vi.mock("@/features/exercises/actions", () => ({}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: () => {} }) }));
vi.mock("@/features/offline/use-elsewhere", () => ({ useElsewhere: () => false }));
vi.mock("@/features/offline/snapshot", () => ({ isElsewhere: () => false, closeAccount: () => {} }));

let { useWorkout } = await import("@/features/workouts/use-workout");
const sameModule = useWorkout;
const { loadQueue } = await import("@/features/workouts/queue");
const { ExerciseCard } = await import("@/features/workouts/exercise-card");
const { Logger } = await import("@/features/workouts/logger");
const { PendingList } = await import("@/features/workouts/pending");

const data = new Map<string, string>();
/** `write`: no se puede escribir ni borrar. `full`: sin espacio, pero borrar sí se puede. */
const fail = { read: false, write: false, full: false, reads: 0 };
/** Lo que se le ha dicho a la persona en una ventana. */
const notices: string[] = [];
const storage = {
  get length() {
    return data.size;
  },
  key: (i: number) => [...data.keys()][i] ?? null,
  getItem: (k: string) => {
    if (fail.read || fail.reads > 0) {
      fail.reads--;
      throw new Error("lectura");
    }
    return data.get(k) ?? null;
  },
  setItem: (k: string, v: string) => {
    if (fail.write || fail.full) throw new Error("QuotaExceededError");
    data.set(k, v);
  },
  removeItem: (k: string) => {
    if (fail.write) throw new Error("bloqueado");
    data.delete(k);
  },
};
vi.stubGlobal("localStorage", storage);
vi.stubGlobal("window", {
  setTimeout: () => 0,
  clearTimeout: () => {},
  setInterval: () => 0,
  clearInterval: () => {},
  addEventListener: () => {},
  removeEventListener: () => {},
  confirm: () => true,
  alert: (message: string) => void notices.push(message),
});
vi.stubGlobal("document", { addEventListener: () => {}, removeEventListener: () => {} });
const online = { onLine: true };
vi.stubGlobal("navigator", online);

const set = (id: string, extra: Partial<SetRow> = {}): SetRow => ({
  id,
  exerciseRowId: "ej",
  position: 0,
  weight: 60,
  reps: 8,
  rir: null,
  rpe: null,
  warmup: false,
  completed: false,
  completedAt: null,
  restEndsAt: null,
  version: 1,
  ...extra,
});
const exercise: ExerciseRow = {
  id: "ej",
  exerciseId: "press",
  name: "Press",
  loadType: "external",
  position: 0,
  targetSets: 3,
  repsMin: 6,
  repsMax: 8,
  targetWeight: 60,
  targetRir: null,
  targetRpe: null,
  restSeconds: 90,
  notes: "",
  version: 1,
};
const workout = {
  session: { id: "s", status: "active", notes: "" },
  exercises: [exercise],
  sets: [set("s1")],
} as unknown as Workout;

let user = 0;
let userId = "";
const render = (initial = workout) => {
  react.next = 0;
  react.effects.length = 0;
  // La llama la prueba, no un componente: React está sustituido arriba.
  // eslint-disable-next-line react-hooks/rules-of-hooks
  return useWorkout(userId, initial);
};
/** Cerrar y volver a abrir: se pierde todo lo que solo estaba en memoria. */
const reload = async () => {
  vi.resetModules();
  ({ useWorkout } = await import("@/features/workouts/use-workout"));
  react.slots.length = 0;
};
const key = () => `gympro:pendiente:${userId}:s`;
const queued = () => JSON.parse(data.get(key()) ?? "[]") as Change[];
const put = (changes: Change[]) => data.set(key(), JSON.stringify(changes));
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
const change = (extra: Partial<Change>): Change => {
  const entry: Change = {
    kind: "set",
    id: "s1",
    op: "op",
    base: 1,
    prior: [],
    data: {},
    set: set(extra.id ?? "s1"),
    ...extra,
  };
  if ("data" in extra) return entry;
  if (entry.kind === "set" && entry.set) return { ...entry, data: dataOfSet(entry.set) };
  if (entry.kind === "exercise" && entry.exercise) {
    return { ...entry, data: dataOfExercise(entry.exercise) };
  }
  return entry;
};
/** Una respuesta del servidor que no llega hasta que la prueba quiere. */
const slow = () => {
  let answer!: (value: unknown) => void;
  server.saveChange.mockImplementationOnce(() => new Promise((resolve) => (answer = resolve)));
  return (value: unknown) => answer(value);
};
const sentToServer = (i: number) => server.saveChange.mock.calls[i][2] as Change;

beforeEach(() => {
  react.slots.length = 0;
  data.clear();
  fail.read = false;
  fail.write = false;
  fail.full = false;
  fail.reads = 0;
  notices.length = 0;
  useWorkout = sameModule;
  online.onLine = true;
  userId = `u${++user}`;
  server.saveChange.mockReset();
  server.findWorkout.mockReset();
  server.loadWorkout.mockReset().mockResolvedValue(workout);
});

describe("seguir entrenando con una petición en curso", () => {
  it("lo nuevo espera detrás y sale cuando la primera responde, sobre su versión", async () => {
    server.saveChange.mockResolvedValue({ result: "ok", version: 3 });
    const answer = slow();
    render().saveSet(set("s1", { reps: 9 }));
    const running = render().flush();
    render().saveSet(set("s1", { reps: 10 }));
    expect(queued().map((c) => [c.data.reps, c.sent ?? false])).toEqual([
      [9, true],
      [10, false],
    ]);
    answer({ result: "ok", version: 2 });
    expect(await running).toBe(true);
    expect(sentToServer(1)).toMatchObject({ base: 2, data: { reps: 10 } });
  });

  it("una respuesta que no llega no adelanta la segunda", async () => {
    server.saveChange.mockRejectedValue(new Error("sin red"));
    put([change({ sent: true }), change({ op: "op-2" })]);
    await render().flush();
    expect(server.saveChange).toHaveBeenCalledTimes(1);
    expect(queued()).toHaveLength(2);
  });

  it("al abrir, todo lo guardado cuenta como enviado: lo nuevo no lo cambia", () => {
    put([change({})]);
    render().saveSet(set("s1", { reps: 12 }));
    expect(queued().map((c) => [c.op === "op", c.sent ?? false])).toEqual([
      [true, true],
      [false, false],
    ]);
  });

  it("sin conexión no se intenta: lo creado aquí sigue siendo local y quitable", async () => {
    online.onLine = false;
    render().saveExercise({ ...exercise, id: "nuevo", version: 0 });
    render().saveSet(set("s2", { exerciseRowId: "nuevo", version: 0 }));
    expect(await render().flush()).toBe(false);
    expect(server.saveChange).not.toHaveBeenCalled();
    render().removeExercise({ ...exercise, id: "nuevo", version: 0 });
    expect(queued()).toEqual([]);
  });
});

describe("resolver", () => {
  const mine = change({ conflict: "changed", sent: true });
  const fresh = { ...workout, sets: [set("s1", { version: 7, reps: 5 })] } as Workout;

  it("P6: «Guardar lo mío» no fuerza y parte de la versión enseñada", async () => {
    server.saveChange.mockResolvedValue({ result: "ok", version: 8 });
    put([mine]);
    render().keepMine(mine, fresh);
    await render().flush();
    expect(sentToServer(0).force).toBeUndefined();
    expect(sentToServer(0)).toMatchObject({ base: 7 });
    expect(sentToServer(0).op).not.toBe("op");
  });

  it("P5: si falla, se reintenta igual, sin forzar y con el mismo identificador", async () => {
    server.saveChange.mockRejectedValueOnce(new Error("corte")).mockResolvedValue({ result: "ok" });
    put([mine]);
    render().keepMine(mine, fresh);
    await render().flush();
    await render().flush();
    expect(sentToServer(1).force).toBeUndefined();
    expect(sentToServer(1).op).toBe(sentToServer(0).op);
  });

  it("si vuelve a cambiar en el servidor, vuelve a preguntar", async () => {
    server.saveChange.mockResolvedValue({ result: "conflict", reason: "changed" });
    put([mine]);
    render().keepMine(mine, fresh);
    await render().flush();
    expect(queued()[0].conflict).toBe("changed");
  });

  it("P7: descartar unas opciones conserva las series pendientes", async () => {
    server.saveChange.mockRejectedValue(new Error("sin red"));
    const options = change({ kind: "exercise", id: "ej", op: "op-ej", conflict: "changed", exercise });
    put([options, change({ op: "op-s", base: 0 })]);
    await render().discard(options);
    expect(queued().map((c) => c.op)).toEqual(["op-s"]);
  });

  it("N5: no se descarta un envío del que no se sabe si llegó", async () => {
    server.saveChange.mockRejectedValue(new Error("se perdió la respuesta"));
    put([change({})]);
    await render().flush();
    await render().discard(queued()[0]);
    expect(queued()).toHaveLength(1);
  });

  it("lo que el servidor rechaza del todo sí se puede descartar", async () => {
    server.saveChange.mockResolvedValue({ result: "error", permanent: true });
    put([change({})]);
    await render().flush();
    expect(queued()[0].sent).toBe(false);
    await render().discard(queued()[0]);
    expect(queued()).toEqual([]);
  });

  it("si la primera se rechaza y hay una segunda, se envía esa", async () => {
    server.saveChange
      .mockResolvedValueOnce({ result: "error", permanent: true })
      .mockResolvedValue({ result: "ok", version: 2 });
    put([change({ sent: true }), change({ op: "op-2" })]);
    expect(await render().flush()).toBe(true);
    expect(sentToServer(1).op).toBe("op-2");
  });
});

describe("leer no es adivinar", () => {
  it("con el dispositivo ilegible no se envía ni se da por guardado", async () => {
    put([change({})]);
    fail.read = true;
    expect(await render().flush()).toBe(false);
    expect(server.saveChange).not.toHaveBeenCalled();
    expect(render().pending()).toBeNull();
    expect(render().state).toBe("unreadable");
  });

  it("si deja de poder leerse justo al confirmar, lo confirmado no se vuelve a enviar", async () => {
    put([change({})]);
    server.saveChange.mockImplementation(async () => {
      fail.read = true;
      return { result: "ok", version: 2 };
    });
    await render().flush();
    fail.read = false;
    await render().flush();
    expect(server.saveChange).toHaveBeenCalledTimes(1);
    expect(render().pending()).toBe(0);
  });

  it("y en cuanto se puede leer, se envía lo que había", async () => {
    server.saveChange.mockResolvedValue({ result: "ok", version: 2 });
    put([change({})]);
    fail.read = true;
    await render().flush();
    fail.read = false;
    expect(await render().flush()).toBe(true);
    expect(server.saveChange).toHaveBeenCalledTimes(1);
  });
});

describe("lecturas que fallan a ratos", () => {
  const written = change({
    kind: "notes",
    id: "s",
    op: "op-notas",
    base: 0,
    set: undefined,
    data: { notes: "guardadas", previous: "" },
  });

  it.each([1, 2, 3, 4])("con %i lecturas fallidas seguidas, apuntar no borra lo que había", (n) => {
    put([written]);
    fail.reads = n;
    render().saveSet(set("s1", { reps: 12 }));
    render().saveSet(set("s1", { reps: 13 }));
    expect(queued().map((c) => c.op)).toContain("op-notas");
  });

  it("sin poder leer no se apunta: ni en la cola ni en pantalla, y se dice", () => {
    put([change({})]);
    fail.read = true;
    render().saveSet(set("s1", { reps: 12 }));
    fail.read = false;
    expect(queued()).toEqual([change({})]);
    expect(render().workout.sets[0].reps).toBe(8);
    expect(render().state).toBe("unreadable");
  });

  it("solo acepta opciones al recuperar la lectura, incluso si quedan solo en memoria", () => {
    const draft = { ...exercise, notes: "Reintento" };
    fail.read = true;
    expect(render().saveExercise(draft)).toBe(false);
    expect(render().workout.exercises[0].notes).toBe("");
    fail.read = false;
    fail.write = true;
    expect(render().saveExercise(draft)).toBe(true);
    expect(render().storageOk).toBe(false);
    expect(render().queue).toMatchObject([{ base: 1, exercise: draft }]);
    expect(render().unnoted).toBe(true);
    expect(queued()).toHaveLength(0);
    expect(server.saveChange).not.toHaveBeenCalled();
  });

  it("lo que no se apuntó se sigue avisando aunque vuelva a poder leerse", async () => {
    fail.read = true;
    render().saveSet(set("s1", { reps: 12 }));
    fail.read = false;
    await render().flush();
    expect(render().refused).toBe(1);
    expect(render().unnoted).toBe(true);
    render().dismissUnnoted();
    expect(render().unnoted).toBe(false);
  });

  it("lo leído desde «Entrenar» no se sustituye sin haberlo adoptado", () => {
    put([change({})]);
    loadQueue(userId, "s");
    fail.read = true;
    render().saveSet(set("s1", { reps: 10 }));
    fail.read = false;
    expect(loadQueue(userId, "s")).toEqual([change({})]);
  });

  it("lo que ya no está en el dispositivo no reaparece al apuntar otra cosa", () => {
    put([change({})]);
    loadQueue(userId, "s");
    data.delete(key());
    fail.read = true;
    render().saveNotes("unas notas");
    fail.read = false;
    expect(render().pending()).toBe(0);
  });
});

describe("colas de la versión publicada, por el camino completo", () => {
  const old = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
  const published = [
    change({ id: old(2), op: old(103), prior: [old(102)] }),
    change({ id: old(3), op: old(104), kind: "set_delete", base: 2, set: undefined }),
    change({ id: old(5), op: old(107), sent: true, conflict: "changed" }),
    change({ id: old(4), op: old(106), sent: true, force: true }),
  ];

  it("se envían con el mismo identificador, se reintentan y no se pierde el aviso", async () => {
    server.saveChange
      .mockRejectedValueOnce(new Error("corte"))
      .mockResolvedValue({ result: "ok", version: 9 });
    put(published);
    await render().flush();
    await render().flush();
    expect(server.saveChange.mock.calls.map((c) => (c[2] as Change).op)).toEqual(
      [103, 103, 104, 106].map(old),
    );
    expect(queued().map((c) => [c.op, c.conflict])).toEqual([[old(107), "changed"]]);
  });

  it("con otra cuenta abierta no sale nada ni se borra", async () => {
    server.saveChange.mockResolvedValue({ result: "wrong_user" });
    put(published);
    await render().flush();
    expect(queued()).toHaveLength(4);
  });
});

const onScreen = (id: string) => render().workout.sets.find((s) => s.id === id)!;
/** Un cambio de peso que chocó con otro dispositivo. */
const clash = (extra: Partial<Change> = {}) =>
  change({ conflict: "changed", sent: true, set: set("s1", { weight: 80 }), ...extra });
/** Una respuesta de lectura que no llega hasta que la prueba quiere. */
const slowRead = () => {
  let answer!: (value: Workout) => void;
  server.loadWorkout.mockImplementationOnce(
    () => new Promise<Workout>((resolve) => (answer = resolve)),
  );
  return (value: Workout = workout) => answer(value);
};

describe("D01: lo descartado no vuelve", () => {
  const other = () =>
    change({ id: "otra", op: "op-otra", set: set("otra", { exerciseRowId: "ej2", position: 5 }) });
  /** Descartar con otro envío sin respuesta: la pantalla no puede repintarse entera. */
  const discardWhileSending = async (mine: Change, saved: Workout, initial = workout) => {
    server.loadWorkout.mockResolvedValue(saved);
    server.saveChange.mockResolvedValue({ result: "ok", version: 2 });
    const answer = slow();
    put([mine, other()]);
    const running = render(initial).flush();
    await render().discard(mine);
    return async () => {
      answer({ result: "ok", version: 2 });
      await running;
    };
  };

  it("ni en la siguiente edición de esa serie, aunque haya otro envío en curso", async () => {
    const finish = await discardWhileSending(clash(), workout);
    expect(onScreen("s1").weight).toBe(60);
    render().saveSet({ ...onScreen("s1"), reps: 9 });
    expect(queued().find((c) => c.id === "s1")!.data).toMatchObject({ weight_kg: 60, reps: 9 });
    await finish();
  });

  it("las notas vuelven a las de la nube", async () => {
    const mine = change({
      kind: "notes",
      id: "s",
      op: "op-n",
      set: undefined,
      data: { notes: "mías", previous: "" },
      conflict: "changed",
      sent: true,
    });
    const saved = { ...workout, session: { ...workout.session, notes: "suyas" } };
    const finish = await discardWhileSending(mine, saved);
    expect(render().workout.session.notes).toBe("suyas");
    await finish();
  });

  it("las opciones vuelven a las de la nube, con su versión", async () => {
    const mine = change({
      kind: "exercise",
      id: "ej",
      op: "op-ej",
      set: undefined,
      exercise: { ...exercise, targetWeight: 90 },
      conflict: "changed",
      sent: true,
    });
    const saved = { ...workout, exercises: [{ ...exercise, targetWeight: 70, version: 4 }] };
    const finish = await discardWhileSending(mine, saved);
    expect(render().workout.exercises[0]).toMatchObject({ targetWeight: 70, version: 4 });
    await finish();
  });

  it("renunciar a quitar un ejercicio lo devuelve con sus series", async () => {
    const mine = change({
      kind: "exercise_delete",
      id: "ej",
      op: "op-del",
      set: undefined,
      data: { known_versions: {}, known_ops: [] },
      conflict: "changed",
      sent: true,
    });
    const finish = await discardWhileSending(mine, workout);
    expect(render().workout.exercises.map((e) => e.id)).toContain("ej");
    expect(onScreen("s1")).toMatchObject({ weight: 60 });
    await finish();
  });

  it("el orden vuelve al de la nube", async () => {
    const two = {
      ...workout,
      exercises: [exercise, { ...exercise, id: "ej2", name: "Remo", position: 1 }],
    };
    const mine = change({
      kind: "order",
      id: "s",
      op: "op-o",
      set: undefined,
      data: { ids: ["ej2", "ej"], previous: ["ej", "ej2"] },
      conflict: "changed",
      sent: true,
    });
    const finish = await discardWhileSending(mine, two, two);
    const order = [...render().workout.exercises].sort((a, b) => a.position - b.position);
    expect(order.map((e) => e.id)).toEqual(["ej", "ej2"]);
    await finish();
  });

  it("sin poder ver la nube no se descarta: sigue pendiente y se dice", async () => {
    put([clash()]);
    server.loadWorkout.mockRejectedValue(new Error("sin red"));
    await render().discard(clash());
    expect(queued()).toEqual([clash()]);
    expect(onScreen("s1").weight).toBe(80);
    expect(notices.join()).toMatch(/no se ha descartado nada/i);
    expect(render().state).not.toBe("saved");
  });

  it("si se cambia esa serie mientras se consulta, el cambio nuevo se queda", async () => {
    put([clash()]);
    const answer = slowRead();
    const discarding = render().discard(clash());
    render().saveSet({ ...onScreen("s1"), reps: 9 });
    answer();
    await discarding;
    expect(queued()).toHaveLength(1);
    expect(queued()[0]).toMatchObject({ conflict: "changed", data: { weight_kg: 80, reps: 9 } });
    expect(onScreen("s1")).toMatchObject({ weight: 80, reps: 9 });
    expect(notices.join()).toMatch(/no se ha descartado nada/i);
  });

  it("un cambio en otra serie mientras se consulta no estorba ni desaparece", async () => {
    server.saveChange.mockRejectedValue(new Error("sin red"));
    put([clash()]);
    const answer = slowRead();
    const discarding = render().discard(clash());
    render().saveSet(set("s2", { position: 1, reps: 5, version: 0 }));
    answer();
    await discarding;
    expect(queued().map((c) => c.id)).toEqual(["s2"]);
    expect(onScreen("s1").weight).toBe(60);
    expect(onScreen("s2").reps).toBe(5);
    expect(notices).toEqual([]);
  });

  it("si se añade una serie al ejercicio que se iba a quitar, no se quita", async () => {
    const added = change({
      kind: "exercise",
      id: "nuevo",
      op: "op-alta",
      base: 0,
      set: undefined,
      exercise: { ...exercise, id: "nuevo", version: 0 },
      conflict: "session_closed",
      sent: true,
    });
    server.saveChange.mockRejectedValue(new Error("sin red"));
    put([added]);
    const answer = slowRead();
    const discarding = render().discard(added);
    render().saveSet(set("s2", { exerciseRowId: "nuevo", version: 0 }));
    answer();
    await discarding;
    expect(queued().map((c) => c.id)).toEqual(["nuevo", "s2"]);
    expect(notices.join()).toMatch(/no se ha descartado nada/i);
  });

  it("la tarjeta se rehace al descartar sus opciones, y solo la suya", async () => {
    // Un formulario abierto guarda en su borrador lo que se acaba de descartar.
    const mine = change({
      kind: "exercise",
      id: "ej",
      op: "op-ej",
      set: undefined,
      exercise: { ...exercise, targetWeight: 90 },
      conflict: "changed",
      sent: true,
    });
    put([mine]);
    const [own, other] = [render().cardKey("ej"), render().cardKey("ej2")];
    await render().discard(mine);
    expect(render().cardKey("ej")).not.toBe(own);
    expect(render().cardKey("ej2")).toBe(other);
  });

  it("pulsar dos veces mientras se consulta no avisa de nada raro", async () => {
    put([clash()]);
    const answer = slowRead();
    const first = render().discard(clash());
    const second = render().discard(clash());
    answer();
    await Promise.all([first, second]);
    expect(queued()).toEqual([]);
    expect(notices).toEqual([]);
  });

  it("de un entrenamiento que ya no existe se descarta sin leer y no queda a la vista", async () => {
    const gone = clash({ conflict: "session_missing" });
    put([gone]);
    server.loadWorkout.mockRejectedValue(new Error("no encontrado"));
    await render().discard(gone);
    expect(queued()).toEqual([]);
    expect(render().workout.sets.map((s) => s.id)).not.toContain("s1");
  });
});

describe("D02: las lecturas atrasadas no cuentan", () => {
  const at = (weight: number, version: number) =>
    ({ ...workout, sets: [set("s1", { weight, version })] }) as Workout;

  it("la que responde tarde no sustituye a la más reciente", async () => {
    const older = slowRead();
    const first = render().refresh();
    const newer = slowRead();
    const second = render().refresh();
    newer(at(95, 3));
    await second;
    older(at(80, 2));
    await first;
    expect(onScreen("s1").weight).toBe(95);
  });

  it("con mala cobertura, una respuesta lenta sirve aunque ya se haya pedido otra", async () => {
    const older = slowRead();
    const first = render().refresh();
    slowRead();
    void render().refresh();
    older(at(80, 2));
    await first;
    expect(onScreen("s1").weight).toBe(80);
  });

  it("ni su fallo cambia el estado", async () => {
    let failOlder!: (error: Error) => void;
    server.loadWorkout.mockImplementationOnce(
      () => new Promise((_, reject) => (failOlder = reject)),
    );
    const first = render().refresh();
    await render().refresh();
    failOlder(new Error("tarde"));
    await first;
    expect(render().state).toBe("saved");
  });
});

describe("D03: un descarte que no queda escrito no es un descarte", () => {
  const second = () => clash({ id: "s2", op: "op-2", set: set("s2", { position: 1 }) });

  it("si era lo único y no se puede borrar, sigue pendiente también al volver a abrir", async () => {
    put([clash()]);
    render().pending();
    fail.write = true;
    await render().discard(clash());
    expect(render().pending()).toBe(1);
    expect(render().state).not.toBe("saved");
    expect(notices.join()).toMatch(/no se ha descartado nada/i);
    await reload();
    fail.write = false;
    expect(render().pending()).toBe(1);
  });

  it("con más cambios y sin espacio, dos fallos seguidos no lo pierden ni lo dan por hecho", async () => {
    server.saveChange.mockRejectedValue(new Error("sin red"));
    put([clash(), second()]);
    render().pending();
    fail.full = true;
    await render().discard(clash());
    await render().discard(clash());
    expect(render().pending()).toBe(2);
    expect(notices).toHaveLength(2);
    // Guardar otra cosa después no se lo lleva por delante.
    fail.full = false;
    render().saveNotes("unas notas");
    expect(queued().map((c) => c.op)).toContain("op");
    await render().discard(clash());
    await reload();
    expect(queued().map((c) => c.op)).not.toContain("op");
    expect(queued().map((c) => c.op)).toContain("op-2");
  });

  it("lo que solo estaba en esta pestaña sí se puede descartar", async () => {
    fail.write = true;
    server.saveChange.mockResolvedValue({ result: "error", permanent: true });
    render().saveSet(set("s1", { weight: 80 }));
    await render().flush();
    await render().discard(render().queue[0]);
    expect(render().pending()).toBe(0);
    expect(notices).toEqual([]);
  });

  it("si en el dispositivo queda un valor anterior de esa serie, no se da por descartado", async () => {
    server.saveChange.mockResolvedValue({ result: "error", permanent: true });
    render().saveSet(set("s1", { weight: 100 }));
    fail.write = true;
    render().saveSet(set("s1", { weight: 101 }));
    await render().flush();
    await render().discard(render().queue[0]);
    expect(render().pending()).toBe(1);
    expect(notices.join()).toMatch(/no se ha descartado nada/i);
  });

  it("los datos ilegibles que no se pueden borrar siguen señalados", async () => {
    data.set(key(), JSON.stringify([change({}), { basura: true }]));
    render().pending();
    fail.write = true;
    render().discardDamaged();
    expect(render().damaged).toBe(true);
    expect(notices).toHaveLength(1);
    await reload();
    fail.write = false;
    expect(render().checkDamaged()).toBe(true);
  });

  it("al cancelar, lo que no se puede borrar sigue pendiente y se dice", async () => {
    put([change({})]);
    render().pending();
    fail.write = true;
    render().clearPending();
    expect(render().pending()).toBe(1);
    expect(notices).toHaveLength(1);
    await reload();
    fail.write = false;
    expect(render().pending()).toBe(1);
  });

  it("«Guardar lo mío» sin nada que enviar tampoco borra lo que no se puede borrar", async () => {
    const removal = change({
      kind: "set_delete",
      set: undefined,
      exerciseRowId: "ej",
      conflict: "changed",
      sent: true,
    });
    put([removal]);
    render().pending();
    fail.write = true;
    render().keepMine(removal, { ...workout, sets: [] });
    expect(render().pending()).toBe(1);
    expect(notices).toHaveLength(1);
  });
});

type Node = { key?: string; type: unknown; props: Record<string, unknown> };
/** Todos los elementos del árbol que devuelve un componente, sin ejecutar los hijos. */
function elements(node: unknown): Node[] {
  if (Array.isArray(node)) return node.flatMap(elements);
  if (!node || typeof node !== "object" || !("props" in node)) return [];
  const element = node as Node;
  return [element, ...elements(element.props.children)];
}
const text = (node: unknown): string => {
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(text).join("");
  return node && typeof node === "object" && "props" in node
    ? text((node as Node).props.children)
    : "";
};

describe("P15: el formulario de opciones recuerda con qué versión se abrió", () => {
  const saved: ExerciseRow[] = [];
  const store = {
    workout: { session: { status: "active" }, exercises: [], sets: [] },
    saveExercise: (next: ExerciseRow) => {
      saved.push(next);
      return true;
    },
  };
  const card = (row: ExerciseRow, sets: SetRow[] = []) => {
    react.next = 0;
    return elements(
      ExerciseCard({
        exercise: row,
        setDraftIds: () => {},
        open: true,
        onToggle: () => {},
        next: null,
        onNext: () => {},
        sets,
        exerciseSets: sets,
        history: { bests: [], sessions: [] },
        userId: "u",
        setup: null,
        onSetup: () => {},
        machine: false,
        store: store as never,
        historyMode: false,
        position: 0,
        total: 1,
        onMove: () => {},
      }),
    );
  };
  it("incluye el nombre y el contador visible en la etiqueta accesible del ejercicio", () => {
    const nodes = card(exercise, [set("a", { completed: true }), set("b", { completed: false })]);
    const toggle = nodes.find((e) => e.props.id === `ejercicio-${exercise.id}`)!;
    expect(toggle.props["aria-label"]).toBeUndefined();
    expect(text(toggle)).toBe("Press 1/2 series hechas");
    expect(elements(toggle).find((e) => text(e).startsWith("1/2"))?.props["aria-hidden"]).toBeUndefined();
  });

  const openThenSave = (later: ExerciseRow) => {
    saved.length = 0;
    const open = card(exercise).find((e) => e.props["aria-label"] === "Opciones de Press")!;
    (open.props.onClick as () => void)();
    const form = card(later).find((e) => typeof e.props.draft === "object")!;
    react.next = 100;
    const button = elements((form.type as (p: unknown) => unknown)(form.props)).find(
      (e) => e.props.children === "Guardar cambios",
    )!;
    (button.props.onClick as () => void)();
    return saved[0];
  };

  it("si cambió en otro sitio, va con la versión de entonces y saldrá el aviso", () => {
    expect(openThenSave({ ...exercise, targetWeight: 80, version: 2 })).toMatchObject({
      targetWeight: 60,
      version: 1,
    });
  });

  it("si solo se confirmó lo mismo, va con la versión nueva", () => {
    expect(openThenSave({ ...exercise, version: 2 })).toMatchObject({ version: 2 });
  });

  it("cerrar, consultar el historial y volver conserva la edición y la versión original", () => {
    saved.length = 0;
    const later = { ...exercise, notes: "Externa", version: 2 };
    const click = (nodes: Node[], label: string) => {
      const button = nodes.find((e) => e.props["aria-label"] === label)!;
      (button.props.onClick as () => void)();
    };
    const options = (row: ExerciseRow) =>
      card(row).find((e) => typeof e.props.setDraft === "function")!.props;
    click(card(exercise), "Opciones de Press");
    const draft = { ...exercise, notes: "Codos juntos" };
    (options(exercise).setDraft as (next: ExerciseRow) => void)(draft);
    (options(exercise).onClose as () => void)();
    click(card(later), "Historial de Press");
    const history = card(later).find((e) => e.props.title === "Historial de Press")!;
    (history.props.onClose as () => void)();
    expect(text(card(later))).toContain("Retomar opciones sin guardar");
    click(card(later), "Opciones de Press");
    expect(options(later).draft).toEqual(draft);
    expect(saved).toHaveLength(0);
    (options(later).onSave as (next: ExerciseRow) => void)(draft);
    expect(saved).toEqual([draft]);
    expect(text(card(later))).not.toContain("Retomar opciones sin guardar");
  });

  it("descartar explícitamente no guarda y la siguiente apertura usa la versión actual", () => {
    saved.length = 0;
    const open = () => {
      const button = card(exercise).find((e) => e.props["aria-label"] === "Opciones de Press")!;
      (button.props.onClick as () => void)();
    };
    open();
    const form = () => card(exercise).find((e) => typeof e.props.setDraft === "function")!.props;
    (form().setDraft as (next: ExerciseRow) => void)({ ...exercise, notes: "Borrador" });
    (form().onDiscard as () => void)();
    expect(text(card(exercise))).not.toContain("Retomar opciones sin guardar");
    open();
    expect(form().draft).toEqual(exercise);
    expect(saved).toHaveLength(0);
  });
});

describe("opciones pendientes al terminar", () => {
  const initial = {
    ...workout,
    exercises: [exercise, { ...exercise, id: "otro", name: "Remo", position: 1 }],
  };
  const page = (historyMode = false) => {
    react.next = 0;
    react.effects.length = 0;
    const outer = Logger({
      userId, initial, historyMode, history: { bests: [], sessions: [] }, library: [],
    });
    return elements((outer.type as (props: unknown) => unknown)(outer.props));
  };
  const press = (nodes: Node[], label: string) => {
    const button = nodes.find((e) => e.type === "button" &&
      (text(e.props.children) === label || e.props["aria-label"] === label));
    expect(button, label).toBeDefined();
    (button!.props.onClick as () => void)();
  };

  // Cada tarjeta conserva sus propios hooks al plegarse. Ejecutar su efecto de
  // alta de borrador, y devolver la limpieza que React haría al cerrarlo.
  const editOptions = (index: number, historyMode = false, undo = false, external = false) => {
    const props = page(historyMode).filter((e) => e.type === ExerciseCard)[index]
      .props as Parameters<typeof ExerciseCard>[0];
    const card = (row = props.exercise) => {
      react.next = 100 * (index + 1);
      react.effects.length = 0;
      return elements(ExerciseCard({ ...props, open: true, exercise: row }));
    };
    press(card(), `Opciones de ${props.exercise.name}`);
    const form = card().find((e) => typeof e.props.setDraft === "function")!;
    const change = form.props.setDraft as (next: ExerciseRow) => void;
    if (!external) change({ ...props.exercise, notes: "Borrador local" });
    if (undo) change(props.exercise);
    card(external ? { ...props.exercise, notes: "Externa", version: 2 } : props.exercise);
    const cleanup = react.effects.map((effect) => effect());
    return () => cleanup.forEach((fn) => { if (typeof fn === "function") fn(); });
  };

  it.each([false, true])("un rechazo conserva ambas opciones y protege el cierre (historial %s)", (historyMode) => {
    editOptions(0, historyMode);
    editOptions(1, historyMode);
    const cards = () => page(historyMode).filter((node) => node.type === ExerciseCard);
    const keys = () => cards().map((node) => node.key);
    const form = () => {
      const props = cards()[1].props as Parameters<typeof ExerciseCard>[0];
      react.next = 200;
      return elements(ExerciseCard({ ...props, open: true }))
        .find((node) => typeof node.props.setDraft === "function")!.props;
    };
    const save = () => {
      const options = form();
      (options.onSave as (draft: unknown) => void)(options.draft);
    };
    const before = keys();
    fail.read = true;
    save();
    fail.read = false;

    // Si cambia una clave, React desmonta la tarjeta y se pierde su borrador.
    expect(keys()).toEqual(before);
    expect(form()).toMatchObject({ dirty: true, draft: { notes: "Borrador local" } });
    expect(cards()[1].props.store).toMatchObject({ unnoted: true, refused: 1 });
    expect(queued()).toHaveLength(0);
    (form().onClose as () => void)();
    press(page(historyMode), historyMode ? "Terminar de corregir" : "Finalizar entrenamiento");
    expect(text(page(historyMode))).toContain("Volver a Press");
    expect(text(page(historyMode))).toContain("Volver a Remo");
    expect(queued()).toHaveLength(0);
  });

  it("un rechazo de serie reinicia sus campos sin desmontar Opciones", () => {
    editOptions(0);
    const current = () => {
      const node = page().find((item) => item.type === ExerciseCard)!;
      const props = node.props as Parameters<typeof ExerciseCard>[0];
      react.next = 100;
      const card = elements(ExerciseCard({ ...props, open: true }));
      const list = card.find((item) => item.type === "ul")!;
      return { key: node.key, fields: list.key, store: props.store };
    };
    const before = current();
    fail.read = true;
    before.store.saveSet(set("s1", { reps: 12 }));
    fail.read = false;
    const after = current();
    expect(after.key).toBe(before.key);
    expect(after.fields).not.toBe(before.fields);
    expect(after.store.workout.sets[0].reps).toBe(8);
    expect(queued()).toHaveLength(0);
  });

  it("incluye dos tarjetas aunque estén plegadas y solo retira la resuelta", () => {
    const resolve = editOptions(0);
    editOptions(1);
    const cards = () => page().filter((e) => e.type === ExerciseCard);
    (cards()[0].props.onToggle as () => void)();
    expect(cards().map((card) => card.props.open)).toEqual([false, false]);
    press(page(), "Finalizar entrenamiento");
    expect(text(page())).toContain("Volver a Press");
    expect(text(page())).toContain("Volver a Remo");
    expect(text(page())).not.toContain("Sí, finalizar");
    resolve();
    expect(text(page())).not.toContain("Volver a Press");
    expect(text(page())).toContain("Volver a Remo");
    expect(queued()).toHaveLength(0);
  });

  it("vuelve a comprobar al confirmar y no inicia el cierre", () => {
    press(page(), "Finalizar entrenamiento");
    editOptions(1);
    press(page(), "Sí, finalizar");
    expect(text(page())).toContain("Volver a Remo");
    expect(text(page())).not.toContain("Sí, finalizar");
    expect(queued()).toHaveLength(0);
  });

  it("también detiene la salida de una corrección de historial", () => {
    editOptions(1, true);
    press(page(true), "Terminar de corregir");
    expect(text(page(true))).toContain("Volver a Remo");
    expect(queued()).toHaveLength(0);
  });

  it("volver de la cancelación mantiene la protección y no envía borradores", () => {
    editOptions(1);
    press(page(), "Cancelar entrenamiento");
    expect(text(page())).toContain("Se perderán las opciones");
    const back = page().find((node) => text(node.props.children) === "Seguir entrenando")!;
    expect(back.props["data-initial"]).toBeDefined();
    press(page(), "Seguir entrenando");
    press(page(), "Finalizar entrenamiento");
    expect(text(page())).toContain("Volver a Remo");
    expect(queued()).toHaveLength(0);
  });

  it("no bloquea por ediciones deshechas ni por cambios solo del servidor", () => {
    editOptions(0, false, true);
    editOptions(1, false, false, true);
    press(page(), "Finalizar entrenamiento");
    expect(text(page())).toContain("Sí, finalizar");
  });
});

describe("«Descartar» desde «Entrenar»", () => {
  const list = () => {
    react.next = 0;
    react.effects.length = 0;
    return PendingList({ userId });
  };
  const loaded = () => {
    put([change({ sent: true })]);
    vi.spyOn(window, "setTimeout").mockImplementation(((run: () => void) => {
      run();
      return 0;
    }) as never);
    list();
    react.effects.forEach((run) => run());
    vi.mocked(window.setTimeout).mockRestore();
    return list();
  };
  const press = async (label: string) => {
    const button = elements(list()).find((e) => e.props.children === label)!;
    await (button.props.onClick as () => Promise<void>)();
  };

  it("si el entrenamiento existe, no se descarta", async () => {
    loaded();
    server.findWorkout.mockResolvedValue("exists");
    await press("Descartar");
    expect(queued()).toHaveLength(1);
  });

  it("sin poder preguntarlo, no se descarta", async () => {
    loaded();
    server.findWorkout.mockRejectedValue(new Error("sin red"));
    await press("Descartar");
    expect(queued()).toHaveLength(1);
  });

  it("si lo pendiente cambia mientras se revisa, no se descarta", async () => {
    loaded();
    server.findWorkout.mockResolvedValue("missing");
    await press("Descartar");
    put([change({ sent: true }), change({ op: "de-otra-pestana", id: "s9" })]);
    await press("Sí, descartarlo todo");
    expect(queued()).toHaveLength(2);
    // Y ahora enseña las dos.
    await press("Sí, descartarlo todo");
    expect(queued()).toEqual([]);
  });

  it("D03: si no se puede borrar, se dice y sigue ahí", async () => {
    loaded();
    server.findWorkout.mockResolvedValue("missing");
    await press("Descartar");
    fail.write = true;
    await press("Sí, descartarlo todo");
    expect(queued()).toHaveLength(1);
    expect(notices.at(-1)).toMatch(/siguen pendientes/i);
    expect(text(list())).toContain("60 kg × 8");
  });

  it("si ya no existe, primero enseña todo lo pendiente y luego descarta", async () => {
    loaded();
    server.findWorkout.mockResolvedValue("missing");
    await press("Descartar");
    expect(queued()).toHaveLength(1);
    expect(text(list())).toContain("60 kg × 8");
    await press("Sí, descartarlo todo");
    expect(queued()).toEqual([]);
  });
});

describe("D03-R1: el dispositivo se bloquea mientras se descarta", () => {
  it("en cualquier punto, o queda descartado o se conserva y se avisa", async () => {
    for (let n = 0; n <= 8; n++) {
      userId = `r1-${n}`;
      react.slots.length = 0;
      notices.length = 0;
      data.clear();
      const rejected = change({ conflict: "changed", sent: true });
      put([rejected]);
      let left = Infinity;
      Object.defineProperty(globalThis, "localStorage", {
        configurable: true,
        get() {
          if (left-- > 0) return storage;
          throw new Error("SecurityError");
        },
      });
      server.saveChange.mockRejectedValue(new Error("sin red"));
      // El bloqueo empieza cuando ya se ha consultado el servidor.
      server.loadWorkout.mockReset().mockImplementation(async () => {
        left = n;
        return workout;
      });
      await render().discard(rejected);
      left = Infinity;
      const kept = queued().length;
      expect([kept, notices.length], `${n} accesos`).toEqual(kept ? [1, 1] : [0, 0]);
      if (kept) expect(notices[0]).toMatch(/^No se ha descartado nada: este dispositivo/);
    }
    Object.defineProperty(globalThis, "localStorage", { configurable: true, value: storage, writable: true });
  });
});

describe("D04-R1: lo que apunta la propia app nunca se aparta", () => {
  it("cada tipo de cambio sobrevive a una recarga", async () => {
    server.saveChange.mockRejectedValue(new Error("sin red"));
    render().saveSet(set("s1", { weight: 62.5, completed: true, completedAt: "2026-12-11T18:00:00.000Z" }));
    render().saveExercise({ ...exercise, id: "nuevo", version: 0, position: 1 });
    render().saveSet(set("s2", { exerciseRowId: "nuevo", weight: null, reps: null, version: 0 }));
    render().reorderExercises(["nuevo", "ej"]);
    render().saveNotes("bien");
    render().removeSet(set("s1"));
    render().removeExercise(exercise);
    const before = queued().map((c) => c.op);
    expect(before.length).toBeGreaterThan(4);
    await reload();
    render();
    expect(loadQueue(userId, "s").map((c) => c.op)).toEqual(before);
    expect(data.get(`gympro:danada:${userId}:s`)).toBeUndefined();
  });
});
