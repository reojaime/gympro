// Récords, comparaciones y cola de cambios pendientes.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { conflictValues } from "@/features/workouts/conflicts";
import {
  acknowledge,
  applyQueue,
  canStore,
  damagedQueue,
  damagedSessions,
  discardDamaged,
  enqueue,
  loadQueue,
  onlyInMemory,
  pendingSessions,
  saveQueue,
  type Change,
} from "@/features/workouts/queue";
import {
  achievedRecords,
  afterEdit,
  beats,
  stillCorrecting,
  compareSets,
  describeSet,
  elapsedSeconds,
  headlineRecords,
  parseNumber,
  previousSet,
  recordSets,
  shortSet,
  targetsChanged,
  totals,
  typedNumber,
} from "@/features/workouts/records";
import type { ExerciseRow, SetRow, Workout } from "@/features/workouts/types";

const set = (id: string, weight: number | null, reps: number | null, extra: Partial<SetRow> = {}) =>
  ({
    id,
    exerciseRowId: "e1",
    position: 0,
    weight,
    reps,
    rir: null,
    rpe: null,
    warmup: false,
    completed: true,
    completedAt: `2026-01-01T10:00:${id.padStart(2, "0")}Z`,
    restEndsAt: null,
    version: 1,
    ...extra,
  }) satisfies SetRow;

const exercise: ExerciseRow = {
  id: "e1",
  exerciseId: "press",
  name: "Press",
  loadType: "external",
  position: 0,
  targetSets: 3,
  repsMin: 8,
  repsMax: 12,
  targetWeight: 60,
  targetRir: null,
  targetRpe: null,
  restSeconds: 90,
  notes: "",
  version: 1,
};

describe("números", () => {
  it("acepta coma o punto", () => {
    expect(parseNumber("62,5")).toBe(62.5);
    expect(parseNumber("62.5")).toBe(62.5);
    expect(parseNumber(" ")).toBeNull();
  });

  it("rechaza lo que no es válido", () => {
    for (const text of ["abc", "-1", "1,2,3", "2000"]) expect(parseNumber(text)).toBeUndefined();
    expect(parseNumber("8,5", { whole: true })).toBeUndefined();
  });

  // Al escribir «11» el campo pasa antes por «1», que sí es válido.
  it("si lo escrito no vale, se queda el valor que había, no un trozo", () => {
    expect(typedNumber("11", null, { max: 10 }).value).toBeNull();
    expect(typedNumber("11", 8, { max: 10 }).value).toBe(8);
    expect(typedNumber("7,5", 8, { max: 10 })).toEqual({ value: 7.5, problem: "" });
    expect(typedNumber("", 8, { max: 10 })).toEqual({ value: null, problem: "" });
  });

  it("explica por qué no se ha guardado", () => {
    expect(typedNumber("11", null, { max: 10 }).problem).toBe("No se guarda: el máximo es 10.");
    expect(typedNumber("0", null, { min: 1, max: 10 }).problem).toBe(
      "No se guarda: el mínimo es 1.",
    );
    expect(typedNumber("2,5", null, { whole: true }).problem).toBe(
      "No se guarda: tiene que ser un número entero.",
    );
    expect(typedNumber("abc", null).problem).toBe("No se guarda: escribe solo un número.");
  });
});

describe("opciones de un ejercicio sin guardar", () => {
  it("detecta que se ha cambiado un objetivo o la nota", () => {
    expect(targetsChanged({ ...exercise }, exercise)).toBe(false);
    expect(targetsChanged({ ...exercise, restSeconds: 120 }, exercise)).toBe(true);
    expect(targetsChanged({ ...exercise, targetWeight: null }, exercise)).toBe(true);
    expect(targetsChanged({ ...exercise, notes: "agarre ancho" }, exercise)).toBe(true);
  });

  // Subir o bajar el ejercicio, o que el servidor lo confirme, no es editarlo.
  it("no cuenta la posición ni la versión", () => {
    expect(targetsChanged({ ...exercise, position: 3, version: 7 }, exercise)).toBe(false);
  });
});

describe("editar una serie ya hecha", () => {
  const made = set("1", 60, 10, { restEndsAt: "2026-01-01T10:02:00Z" });
  const unmarked = { completed: false, completedAt: null, restEndsAt: null };

  it("borrar el peso la desmarca, con carga externa y con ayuda", () => {
    for (const loadType of ["external", "assisted"] as const) {
      expect(afterEdit({ ...made, weight: null }, loadType)).toMatchObject(unmarked);
    }
  });

  it("borrar las repeticiones la desmarca siempre", () => {
    for (const loadType of ["external", "assisted", "bodyweight"] as const) {
      expect(afterEdit({ ...made, reps: null }, loadType)).toMatchObject(unmarked);
      expect(afterEdit({ ...made, reps: 0 }, loadType)).toMatchObject(unmarked);
    }
  });

  it("con peso corporal puede no haber lastre", () => {
    expect(afterEdit({ ...made, weight: null }, "bodyweight").completed).toBe(true);
  });

  it("vaciar un número para escribir otro espera a que se salga del campo", () => {
    expect(stillCorrecting(made, { weight: null }, "external")).toBe(true);
    expect(stillCorrecting(made, { reps: null }, "external")).toBe(true);
    expect(stillCorrecting(made, { reps: 0 }, "bodyweight")).toBe(true);
  });

  it("lo que no la desmarcaría, y las series sin hacer, se guardan al momento", () => {
    expect(stillCorrecting(made, { weight: 62.5 }, "external")).toBe(false);
    expect(stillCorrecting(made, { weight: null }, "bodyweight")).toBe(false);
    expect(stillCorrecting({ ...made, completed: false }, { weight: null }, "external")).toBe(false);
  });

  it("cambiar un valor por otro válido la deja hecha, también con 0 kg", () => {
    expect(afterEdit({ ...made, weight: 0 }, "external").completed).toBe(true);
    expect(afterEdit({ ...made, weight: 62.5, reps: 8 }, "external")).toMatchObject({
      completed: true,
      completedAt: made.completedAt,
    });
  });
});

describe("peso desconocido", () => {
  const unknown = set("1", null, 12);
  const bests = [{ weight: 20, reps: 8 }];

  it("no cuenta como 0 kg de ayuda ni como récord", () => {
    expect(recordSets([unknown], bests, "assisted").size).toBe(0);
    expect(recordSets([unknown], bests, "external").size).toBe(0);
    expect(achievedRecords([unknown], bests, "assisted")).toEqual([]);
  });

  it("con peso corporal sí es «sin lastre»", () => {
    expect(recordSets([unknown], [{ weight: 0, reps: 8 }], "bodyweight").get("1")).toBe("reps");
  });

  it("no se escribe como 0 kg ni se compara como tal", () => {
    expect(describeSet({ weight: null, reps: 8 }, "assisted")).toBe("— kg de ayuda × 8");
    expect(shortSet({ weight: null, reps: 8, rir: null, rpe: null, warmup: false }, "external")).toBe(
      "—×8",
    );
    expect(compareSets({ weight: 20, reps: 10 }, { weight: null, reps: 8 }, "assisted")).toEqual({
      trend: "up",
      text: "+2 rep",
    });
  });
});

describe("récords", () => {
  const bests = [
    { weight: 60, reps: 12 },
    { weight: 75, reps: 6 },
  ];

  it("carga externa: más peso, o más repeticiones con el mismo peso", () => {
    expect(headlineRecords(bests, "external")[0].mark).toEqual({ weight: 75, reps: 6 });
    expect(beats({ weight: 77.5, reps: 1 }, bests, "external")).toBe("weight");
    expect(beats({ weight: 60, reps: 13 }, bests, "external")).toBe("reps");
    expect(beats({ weight: 60, reps: 12 }, bests, "external")).toBeNull();
    expect(beats({ weight: 70, reps: 20 }, bests, "external")).toBeNull();
  });

  it("asistido: el récord es la menor ayuda, nunca la mayor", () => {
    const help = [
      { weight: 40, reps: 8 },
      { weight: 25, reps: 5 },
    ];
    expect(headlineRecords(help, "assisted")).toEqual([{ label: "Menor ayuda", mark: help[1] }]);
    expect(beats({ weight: 20, reps: 3 }, help, "assisted")).toBe("weight");
    expect(beats({ weight: 50, reps: 3 }, help, "assisted")).toBeNull();
  });

  it("peso corporal: sin lastre mandan las repeticiones", () => {
    const marks = [
      { weight: 0, reps: 15 },
      { weight: 10, reps: 6 },
    ];
    expect(headlineRecords(marks, "bodyweight").map((r) => r.label)).toEqual([
      "Récord sin lastre",
      "Récord con lastre",
    ]);
    expect(beats({ weight: 0, reps: 16 }, marks, "bodyweight")).toBe("reps");
    expect(beats({ weight: 12.5, reps: 1 }, marks, "bodyweight")).toBe("weight");
  });

  it("sin historial no hay récords", () => {
    expect(headlineRecords([], "external")).toEqual([]);
    expect(recordSets([set("1", 100, 10)], [], "external").size).toBe(0);
  });

  it("no cuentan calentamientos ni series sin completar", () => {
    const sets = [
      set("1", 200, 5, { warmup: true }),
      set("2", 200, 5, { completed: false }),
      set("3", 80, 5),
    ];
    expect([...recordSets(sets, bests, "external").keys()]).toEqual(["3"]);
  });

  it("si se mejora varias veces en el día, el resumen enseña la mejor", () => {
    const sets = [set("1", 77.5, 5), set("2", 80, 3), set("3", 60, 13), set("4", 60, 14)];
    expect(achievedRecords(sets, bests, "external")).toEqual([
      { kind: "weight", weight: 80, reps: 3 },
      { kind: "reps", weight: 60, reps: 14 },
    ]);
  });

  it("peso nuevo y después más repeticiones con él: enseña los dos récords", () => {
    const sets = [set("1", 75, 8), set("2", 75, 10), set("3", 75, 9), set("4", 75, 12)];
    expect(achievedRecords(sets, [{ weight: 70, reps: 8 }], "external")).toEqual([
      { kind: "weight", weight: 75, reps: 8 },
      { kind: "reps", weight: 75, reps: 12 },
    ]);
  });
});

describe("comparación con la última vez", () => {
  const last = [
    { weight: 40, reps: 10, rir: null, rpe: null, warmup: true },
    { weight: 60, reps: 12, rir: null, rpe: null, warmup: false },
    { weight: 70, reps: 10, rir: null, rpe: null, warmup: false },
  ];
  const now = [
    set("1", null, null, { warmup: true }),
    set("2", null, null),
    set("3", null, null),
    set("4", null, null),
  ];

  it("empareja efectivas con efectivas y no inventa las que faltan", () => {
    expect(previousSet(now, now[0], last)?.weight).toBe(40);
    expect(previousSet(now, now[1], last)?.weight).toBe(60);
    expect(previousSet(now, now[2], last)?.weight).toBe(70);
    expect(previousSet(now, now[3], last)).toBeNull();
    expect(previousSet(now, now[1], undefined)).toBeNull();
  });

  it("indica si se mejora, también con ayuda", () => {
    expect(compareSets({ weight: 72.5, reps: 10 }, { weight: 70, reps: 10 }, "external")).toEqual({
      trend: "up",
      text: "+2,5 kg",
    });
    expect(compareSets({ weight: 20, reps: 8 }, { weight: 25, reps: 8 }, "assisted").trend).toBe(
      "up",
    );
    expect(compareSets({ weight: 75, reps: 6 }, { weight: 70, reps: 8 }, "external").trend).toBe(
      "mixed",
    );
  });
});

describe("resumen y duración", () => {
  it("no cuenta las pausas", () => {
    const session = {
      id: "s",
      name: "x",
      status: "paused" as const,
      startedAt: "2026-01-01T10:00:00Z",
      endedAt: null,
      pausedAt: "2026-01-01T10:30:00Z",
      pausedSeconds: 300,
      notes: "",
    };
    expect(elapsedSeconds(session, Date.parse("2026-01-01T12:00:00Z"))).toBe(1500);
  });

  it("cuenta series y repeticiones, sin ninguna métrica de volumen", () => {
    expect(
      totals([exercise], [set("1", 60, 10), set("2", 40, 8, { warmup: true }), set("3", 60, 9)]),
    ).toEqual({ exercises: 1, sets: 2, warmups: 1, reps: 19, pending: 0 });
  });

  it("el código de la aplicación no menciona el volumen de entrenamiento", () => {
    const root = fileURLToPath(new URL("../src", import.meta.url));
    const offenders = (readdirSync(root, { recursive: true }) as string[])
      .filter((file) => /\.(ts|tsx)$/.test(file))
      .filter((file) => /volumen total|totalVolume|kg\s*[×x*]\s*reps/i.test(
        readFileSync(join(root, file), "utf8"),
      ));
    expect(offenders).toEqual([]);
  });
});

describe("aviso de conflicto: lo de este dispositivo y lo guardado", () => {
  const session = {
    id: "s",
    name: "x",
    status: "active" as const,
    startedAt: "2026-01-01T10:00:00Z",
    endedAt: null,
    pausedAt: null,
    pausedSeconds: 0,
    notes: "",
  };
  const curl: ExerciseRow = { ...exercise, id: "e2", name: "Curl", position: 1 };
  const local: Workout = { session, exercises: [exercise, curl], sets: [set("1", 60, 10)] };
  const saved: Workout = {
    session: { ...session, notes: "Del otro" },
    exercises: [{ ...exercise, restSeconds: 120 }, curl],
    sets: [set("1", 45, 8, { rir: 2 })],
  };
  const base = { id: "1", op: "a", base: 1, prior: [], data: {} };

  it("una serie", () => {
    expect(conflictValues({ ...base, kind: "set", set: set("1", 60, 10) }, local, saved)).toEqual({
      title: "Una serie de Press",
      mine: "60 kg × 10 · hecha",
      saved: "45 kg × 8 · RIR 2 · hecha",
    });
  });

  it("una serie borrada en cualquiera de los dos lados", () => {
    expect(conflictValues({ ...base, kind: "set_delete" }, local, saved)).toMatchObject({
      mine: "Borrada",
      saved: "45 kg × 8 · RIR 2 · hecha",
    });
    const gone = conflictValues({ ...base, kind: "set", set: set("1", 60, 10) }, local, {
      ...saved,
      sets: [],
    });
    expect(gone.saved).toBe("Ya no existe");
  });

  it("quitar un ejercicio enseña las series que se perderían", () => {
    expect(
      conflictValues({ ...base, kind: "exercise_delete", id: "e1" }, local, saved),
    ).toEqual({
      title: "Press",
      mine: "Quitarlo",
      saved:
        "Series: 3 · Reps mín.: 8 · Reps máx.: 12 · Peso: 60 · Descanso: 120. Apuntado: 45 kg × 8 · RIR 2 · hecha",
    });
  });

  it("opciones de un ejercicio: solo lo que difiere", () => {
    const mine = { ...exercise, restSeconds: 60 };
    expect(
      conflictValues({ ...base, kind: "exercise", id: "e1", exercise: mine }, local, saved),
    ).toEqual({ title: "Opciones de Press", mine: "Descanso: 60", saved: "Descanso: 120" });
  });

  it("notas y orden", () => {
    expect(
      conflictValues({ ...base, kind: "notes", id: "s", data: { notes: "Mías" } }, local, saved),
    ).toEqual({ title: "Notas", mine: "Mías", saved: "Del otro" });
    expect(
      conflictValues(
        { ...base, kind: "order", id: "s", data: { ids: ["e2", "e1"] } },
        local,
        saved,
      ),
    ).toEqual({ title: "Orden de los ejercicios", mine: "Curl, Press", saved: "Press, Curl" });
  });

  it("sin conexión enseña lo propio y no se inventa lo guardado", () => {
    expect(
      conflictValues({ ...base, kind: "set", set: set("1", 60, 10) }, local, null),
    ).toMatchObject({ mine: "60 kg × 10 · hecha", saved: null });
  });
});

describe("cola de cambios pendientes", () => {
  /** Como la app: el identificador y los datos son los de la fila apuntada al lado. */
  const change = (op: string, extra: Partial<Change> = {}): Change => {
    const row = extra.set ?? set(extra.id ?? "s1", 60, 10);
    const data = {
      session_exercise_id: row.exerciseRowId,
      weight_kg: row.weight,
      reps: row.reps,
      rir: row.rir,
      rpe: row.rpe,
      is_warmup: row.warmup,
      is_completed: row.completed,
      completed_at: row.completedAt,
      rest_ends_at: row.restEndsAt,
    };
    return { kind: "set", id: row.id, op, base: 1, prior: [], data, set: row, ...extra };
  };

  it("junta las ediciones que aún no han salido y conserva la versión de partida", () => {
    const queue = enqueue(enqueue([], change("a")), change("b", { base: 9 }));
    expect(queue).toHaveLength(1);
    expect(queue[0]).toMatchObject({ op: "b", base: 1, prior: [] });
  });

  it("si se editó mientras se enviaba, lo nuevo sigue pendiente sobre la versión nueva", () => {
    const sent = change("a", { sent: true });
    const queue = acknowledge(enqueue([sent], change("b")), sent, 2);
    // La segunda entrada espera detrás de la enviada y se queda al confirmarse esta.
    expect(queue).toMatchObject([{ op: "b", base: 2, prior: [] }]);
    expect(acknowledge(queue, queue[0], 3)).toEqual([]);
  });

  it("un conflicto no desaparece por seguir editando", () => {
    const queue = enqueue([change("a", { conflict: "changed" })], change("b"));
    expect(queue[0].conflict).toBe("changed");
  });

  const removeE1 = (op: string, data: Change["data"] = {}): Change => ({
    kind: "exercise_delete",
    id: "e1",
    op,
    base: 1,
    prior: [],
    data,
  });
  const ofE1 = { ...set("1", 60, 10), exerciseRowId: "e1" };

  it("quitar un ejercicio conserva las series pendientes: salen antes que el borrado", () => {
    const queue = enqueue([change("a", { set: ofE1 })], removeE1("z"));
    expect(queue.map((c) => c.kind)).toEqual(["set", "exercise_delete"]);
  });

  it("al quitar un ejercicio recuerda los envíos de sus series que no tuvieron respuesta", () => {
    const queue = enqueue(
      [change("a", { sent: true, prior: ["z"], set: ofE1 })],
      removeE1("b", { known_versions: { "1": 1 }, known_ops: [] }),
    );
    expect(queue[1].data).toEqual({ known_versions: { "1": 1 }, known_ops: ["z", "a"] });
  });

  it("dos movimientos: el segundo espera y parte del primero cuando se confirma", () => {
    const move = (op: string, ids: string[], previous: string[], sent = false): Change => ({
      kind: "order",
      id: "s",
      op,
      base: 0,
      prior: [],
      sent,
      data: { ids, previous },
    });
    const first = move("a", ["2", "1"], ["1", "2"], true);
    const queue = enqueue([first], move("b", ["1", "2"], ["2", "1"]));
    expect(queue.map((c) => c.op)).toEqual(["a", "b"]);
    expect(queue[1].data).toEqual({ ids: ["1", "2"], previous: ["1", "2"] });
    expect(acknowledge(queue, first)[0].data.previous).toEqual(["2", "1"]);
  });

  it("reconstruye la pantalla con lo que aún no se ha enviado", () => {
    const workout: Workout = {
      session: {
        id: "s",
        name: "x",
        status: "active",
        startedAt: "2026-01-01T10:00:00Z",
        endedAt: null,
        pausedAt: null,
        pausedSeconds: 0,
        notes: "",
      },
      exercises: [exercise],
      sets: [set("1", 60, 10)],
    };
    const result = applyQueue(workout, [
      change("a", { id: "1", set: set("1", 65, 8) }),
      change("b", { id: "2", set: set("2", 70, 5) }),
      { kind: "notes", id: "s", op: "c", base: 0, prior: [], data: { notes: "Bien" } },
    ]);
    expect(result.sets.map((s) => s.weight)).toEqual([65, 70]);
    expect(result.session.notes).toBe("Bien");
  });

  function fakeStorage() {
    const data = new Map<string, string>();
    const storage = {
      get length() {
        return data.size;
      },
      key: (i: number) => [...data.keys()][i] ?? null,
      getItem: (key: string) => data.get(key) ?? null,
      setItem: (key: string, value: string) => void data.set(key, value),
      removeItem: (key: string) => void data.delete(key),
    } as Storage;
    return { data, storage };
  }

  it("lo pendiente sigue ahí al volver a abrir la aplicación", () => {
    const { storage } = fakeStorage();
    saveQueue("rosa", "s1", [change("a", { sent: true })], storage);
    expect(loadQueue("rosa", "s1", storage)).toEqual([change("a", { sent: true })]);
  });

  it("una cola dañada no se tira: se aparta y se puede avisar", () => {
    const { data, storage } = fakeStorage();
    data.set("gympro:pendiente:eva:s1", "{roto");
    expect(loadQueue("eva", "s1", storage)).toEqual([]);
    expect(damagedQueue("eva", "s1", storage)).toBe("{roto");
    expect(damagedSessions("eva", storage)).toEqual(["s1"]);
    // Seguir entrenando no la pisa.
    saveQueue("eva", "s1", [change("a")], storage);
    expect(damagedQueue("eva", "s1", storage)).toBe("{roto");
    discardDamaged("eva", "s1", storage);
    expect(damagedQueue("eva", "s1", storage)).toBeNull();
  });

  it("si solo una entrada es ilegible, las demás se envían", () => {
    const { data, storage } = fakeStorage();
    data.set("gympro:pendiente:ines:s1", JSON.stringify([change("a"), { basura: true }]));
    expect(loadQueue("ines", "s1", storage)).toEqual([change("a")]);
    expect(damagedQueue("ines", "s1", storage)).toContain("basura");
  });

  it("si el navegador no deja guardar, la cola sigue en memoria y se sabe", () => {
    const { storage } = fakeStorage();
    const full = {
      ...storage,
      setItem: () => {
        throw new Error("QuotaExceededError");
      },
    } as Storage;
    expect(saveQueue("noa", "s1", [change("a")], full)).toBe(false);
    expect(loadQueue("noa", "s1", full)).toHaveLength(1);
    expect(pendingSessions("noa", full)).toEqual([{ sessionId: "s1", changes: 1 }]);
    expect(onlyInMemory("noa")).toBe(1);
    expect(onlyInMemory("otra")).toBe(0);
    // En cuanto puede guardar, deja de depender de la memoria.
    expect(saveQueue("noa", "s1", [change("a")], storage)).toBe(true);
    expect(onlyInMemory("noa")).toBe(0);
  });

  it("una cola dañada se sigue señalando aunque no se pueda apartar", () => {
    const { data, storage } = fakeStorage();
    data.set("gympro:pendiente:lola:s1", "{roto");
    const full = {
      ...storage,
      setItem: () => {
        throw new Error("QuotaExceededError");
      },
    } as Storage;
    expect(loadQueue("lola", "s1", full)).toEqual([]);
    expect(damagedQueue("lola", "s1", full)).toBe("{roto");
    discardDamaged("lola", "s1", full);
    expect(damagedQueue("lola", "s1", full)).toBeNull();
  });

  it("sabe si el navegador deja guardar", () => {
    const { data, storage } = fakeStorage();
    expect(canStore(storage)).toBe(true);
    expect(data.size).toBe(0);
    const blocked = {
      ...storage,
      setItem: () => {
        throw new Error("SecurityError");
      },
    } as Storage;
    expect(canStore(blocked)).toBe(false);
  });

  it("cada cuenta solo ve sus propios cambios pendientes", () => {
    const { data, storage } = fakeStorage();

    saveQueue("ana", "s1", [change("a")], storage);
    expect(loadQueue("ana", "s1", storage)).toHaveLength(1);
    expect(loadQueue("luis", "s1", storage)).toEqual([]);
    expect(pendingSessions("luis", storage)).toEqual([]);
    expect(pendingSessions("ana", storage)).toEqual([{ sessionId: "s1", changes: 1 }]);
    saveQueue("ana", "s1", [], storage);
    expect(data.size).toBe(0);
  });
});
