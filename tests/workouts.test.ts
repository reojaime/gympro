// Récords, comparaciones y cola de cambios pendientes.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  acknowledge,
  applyQueue,
  enqueue,
  loadQueue,
  pendingSessions,
  saveQueue,
  type Change,
} from "@/features/workouts/queue";
import {
  achievedRecords,
  beats,
  compareSets,
  elapsedSeconds,
  headlineRecords,
  parseNumber,
  previousSet,
  recordSets,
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

describe("cola de cambios pendientes", () => {
  const change = (op: string, extra: Partial<Change> = {}): Change => ({
    kind: "set",
    id: "s1",
    op,
    base: 1,
    prior: [],
    data: {},
    set: set("1", 60, 10),
    ...extra,
  });

  it("junta las ediciones de una serie y conserva la versión de partida", () => {
    const queue = enqueue(enqueue([], change("a", { sent: true })), change("b", { base: 9 }));
    expect(queue).toHaveLength(1);
    expect(queue[0]).toMatchObject({ op: "b", base: 1, prior: ["a"] });
  });

  it("si se editó mientras se enviaba, lo nuevo sigue pendiente sobre la versión nueva", () => {
    const sent = change("a", { sent: true });
    const queue = acknowledge(enqueue([sent], change("b")), sent, 2);
    expect(queue).toMatchObject([{ op: "b", base: 2, prior: [] }]);
    expect(acknowledge(queue, queue[0], 3)).toEqual([]);
  });

  it("un conflicto no desaparece por seguir editando", () => {
    const queue = enqueue([change("a", { conflict: "changed" })], change("b"));
    expect(queue[0].conflict).toBe("changed");
  });

  it("quitar un ejercicio descarta los cambios pendientes de sus series", () => {
    const queue = enqueue([change("a")], {
      kind: "exercise_delete",
      id: "e1",
      op: "z",
      base: 1,
      prior: [],
      data: {},
    });
    expect(queue.map((c) => c.kind)).toEqual(["exercise_delete"]);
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

  it("cada cuenta solo ve sus propios cambios pendientes", () => {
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

    saveQueue("ana", "s1", [change("a")], storage);
    expect(loadQueue("ana", "s1", storage)).toHaveLength(1);
    expect(loadQueue("luis", "s1", storage)).toEqual([]);
    expect(pendingSessions("luis", storage)).toEqual([]);
    expect(pendingSessions("ana", storage)).toEqual([{ sessionId: "s1", changes: 1 }]);
    saveQueue("ana", "s1", [], storage);
    expect(data.size).toBe(0);
  });
});
