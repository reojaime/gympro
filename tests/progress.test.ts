// Barra de series: avance del entrenamiento (función pura).
import { describe, expect, it } from "vitest";
import { currentSetId, exerciseProgress, exerciseToOpen, seriesProgress, visibleExercise } from "@/features/workouts/progress";
import { totals } from "@/features/workouts/records";
import type { ExerciseRow, History, SetRow } from "@/features/workouts/types";

const row = (id: string, position: number, exerciseId = id): ExerciseRow => ({
  id,
  exerciseId,
  name: id,
  loadType: "external",
  position,
  targetSets: 3,
  repsMin: 8,
  repsMax: 10,
  targetWeight: null,
  targetRir: null,
  targetRpe: null,
  restSeconds: 90,
  notes: "",
  version: 1,
});

let clock = 0;
const set = (id: string, exerciseRowId: string, position: number, extra: Partial<SetRow> = {}): SetRow => ({
  id,
  exerciseRowId,
  position,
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
const done = (id: string, exerciseRowId: string, position: number, extra: Partial<SetRow> = {}) =>
  set(id, exerciseRowId, position, {
    completed: true,
    completedAt: `2026-01-01T10:00:${String(++clock).padStart(2, "0")}Z`,
    ...extra,
  });

const noHistory: History = { bests: [], sessions: [] };

describe("barra de series", () => {
  it("un segmento por serie efectiva, sin calentamientos, y un hueco entre ejercicios", () => {
    const exercises = [row("a", 0), row("b", 1)];
    const sets = [
      done("w", "a", 0, { warmup: true }),
      done("a1", "a", 1),
      set("a2", "a", 2),
      set("b1", "b", 0),
      set("b2", "b", 1),
    ];
    const { segments } = seriesProgress(exercises, sets, noHistory);
    expect(segments.map((s) => s.id)).toEqual(["a1", "a2", "b1", "b2"]);
    expect(segments.map((s) => s.gap)).toEqual([false, false, true, false]);
    expect(segments.map((s) => s.done)).toEqual([true, false, false, false]);
  });

  it("sigue el orden de los ejercicios, no el de la lista que llega", () => {
    const exercises = [row("b", 1), row("a", 0)];
    const sets = [set("b1", "b", 0), set("a1", "a", 0)];
    expect(seriesProgress(exercises, sets, noHistory).segments.map((s) => s.id)).toEqual(["a1", "b1"]);
  });

  it("un ejercicio sin series efectivas no deja hueco", () => {
    const exercises = [row("a", 0), row("b", 1), row("c", 2)];
    const sets = [set("a1", "a", 0), done("bw", "b", 0, { warmup: true }), set("c1", "c", 0)];
    const { segments } = seriesProgress(exercises, sets, noHistory);
    expect(segments.map((s) => s.gap)).toEqual([false, true]);
  });

  it("el texto alternativo cuenta las series, en singular y en plural", () => {
    const exercises = [row("a", 0)];
    expect(seriesProgress(exercises, [], noHistory).label).toBe("Todavía no hay series");
    expect(seriesProgress(exercises, [done("a1", "a", 0)], noHistory).label).toBe("1 de 1 ejercicio hecho, 1 de 1 serie hecha");
    expect(
      seriesProgress(exercises, [done("a1", "a", 0), set("a2", "a", 1), set("a3", "a", 2)], noHistory).label,
    ).toBe("1 de 1 ejercicio hecho, 1 de 3 series hechas");
  });

  it("agrupa las series por ejercicio y cuenta los ejercicios completos", () => {
    const exercises = [row("a", 0), row("b", 1)];
    const sets = [
      done("a1", "a", 0), done("a2", "a", 1),
      done("b1", "b", 0), set("b2", "b", 1), set("b3", "b", 2),
    ];
    const { exercises: spans, label } = seriesProgress(exercises, sets, noHistory);
    expect(spans).toEqual([
      { id: "a", done: 2, total: 2, records: 0, complete: true, touched: true },
      { id: "b", done: 1, total: 3, records: 0, complete: false, touched: true },
    ]);
    expect(label).toBe("2 de 2 ejercicios hechos, 3 de 5 series hechas");
  });

  it("marca como récord la serie que bate el historial y lo dice en el texto", () => {
    const past: History = {
      bests: [{ exercise: "a", loadType: "external", weight: 60, reps: 10, at: "2025-12-01T10:00:00Z" }],
      sessions: [],
    };
    const sets = [done("a1", "a", 0, { weight: 62.5, reps: 8 }), done("a2", "a", 1, { weight: 50, reps: 8 })];
    const progress = seriesProgress([row("a", 0)], sets, past);
    expect(progress.segments.map((s) => s.record)).toEqual([true, false]);
    expect(progress.records).toBe(1);
    expect(progress.label).toBe("1 de 1 ejercicio hecho, 2 de 2 series hechas, 1 récord");
  });

  it("una serie sin hacer nunca es récord", () => {
    const past: History = {
      bests: [{ exercise: "a", loadType: "external", weight: 60, reps: 10, at: "2025-12-01T10:00:00Z" }],
      sessions: [],
    };
    const progress = seriesProgress([row("a", 0)], [set("a1", "a", 0, { weight: 100, reps: 5 })], past);
    expect(progress.segments[0]).toMatchObject({ done: false, record: false });
  });

  it("con el mismo ejercicio repetido, el récord no se cuenta dos veces", () => {
    const past: History = {
      bests: [{ exercise: "x", loadType: "external", weight: 60, reps: 10, at: "2025-12-01T10:00:00Z" }],
      sessions: [],
    };
    const exercises = [row("a", 0, "x"), row("b", 1, "x")];
    const sets = [done("a1", "a", 0, { weight: 70, reps: 5 }), done("b1", "b", 0, { weight: 70, reps: 5 })];
    expect(seriesProgress(exercises, sets, past).segments.map((s) => s.record)).toEqual([true, false]);
  });

  it("las series hechas coinciden con las que cuentan en el resumen", () => {
    const exercises = [row("a", 0), row("b", 1)];
    const sets = [
      done("w", "a", 0, { warmup: true }),
      done("a1", "a", 1),
      done("a2", "a", 2),
      set("b1", "b", 0),
    ];
    expect(seriesProgress(exercises, sets, noHistory).done).toBe(totals(exercises, sets).sets);
  });
});

describe("avance y apertura de ejercicios", () => {
  it("el avance de un ejercicio no cuenta calentamientos", () => {
    const sets = [done("w", "a", 0, { warmup: true }), done("a1", "a", 1), set("a2", "a", 2)];
    expect(exerciseProgress(sets)).toEqual({ done: 1, total: 2, complete: false });
  });

  it("completo solo con todas las series efectivas hechas, y nunca vacío", () => {
    expect(exerciseProgress([done("a1", "a", 0), done("a2", "a", 1)]).complete).toBe(true);
    expect(exerciseProgress([]).complete).toBe(false);
    expect(exerciseProgress([done("w", "a", 0, { warmup: true })]).complete).toBe(false);
  });

  it("al entrar se abre el primero con series por hacer", () => {
    const exercises = [row("a", 0), row("b", 1), row("c", 2)];
    const sets = [done("a1", "a", 0), set("b1", "b", 0), set("c1", "c", 0)];
    expect(exerciseToOpen(exercises, sets)).toBe("b");
  });

  it("si todo está hecho se abre el primero; sin ejercicios, ninguno", () => {
    const exercises = [row("b", 1), row("a", 0)];
    const sets = [done("a1", "a", 0), done("b1", "b", 0)];
    expect(exerciseToOpen(exercises, sets)).toBe("a");
    expect(exerciseToOpen([], [])).toBeNull();
  });

  it("el siguiente salta los ya completos y, si no hay pendientes, toma el siguiente", () => {
    const exercises = [row("a", 0), row("b", 1), row("c", 2)];
    const sets = [done("a1", "a", 0), done("b1", "b", 0), set("c1", "c", 0)];
    expect(exerciseToOpen(exercises, sets, "a")).toBe("c");
    const all = [done("a1", "a", 0), done("b1", "b", 0), done("c1", "c", 0)];
    expect(exerciseToOpen(exercises, all, "a")).toBe("b");
  });

  it("después del último no hay siguiente, aunque queden pendientes antes", () => {
    const exercises = [row("a", 0), row("b", 1)];
    const sets = [set("a1", "a", 0), done("b1", "b", 0)];
    expect(exerciseToOpen(exercises, sets, "b")).toBeNull();
  });
});

describe("selección de tarjeta al recuperar cambios locales", () => {
  const exercises = [row("Dominadas", 0), row("Remo", 1)];
  const initial = [
    done("d1", "Dominadas", 0), done("d2", "Dominadas", 1), done("d3", "Dominadas", 2),
    set("d4", "Dominadas", 3), set("r1", "Remo", 0),
  ];
  const recovered = initial.map((s) => s.id === "d4" ? { ...s, completed: true } : s);

  it("sin interacción pasa de Dominadas 3/4 a Remo al aparecer el 4/4", () => {
    expect(visibleExercise(exercises, initial, undefined)).toBe("Dominadas");
    expect(visibleExercise(exercises, recovered, undefined)).toBe("Remo");
  });

  it("al escribir o completar manualmente la cuarta serie conserva la tarjeta elegida", () => {
    const editing = visibleExercise(exercises, initial, undefined);
    expect(visibleExercise(exercises, recovered, editing)).toBe("Dominadas");
    expect(visibleExercise(exercises, initial, "Remo")).toBe("Remo");
  });

  it("ni reabre lo plegado ni sustituye una tarjeta eliminada", () => {
    expect(visibleExercise(exercises, recovered, null)).toBeNull();
    expect(visibleExercise(exercises.slice(1), recovered, "Dominadas")).toBeNull();
  });
});

describe("la serie que toca", () => {
  it("es la primera sin hacer, sin contar calentamientos", () => {
    const rows = [set("w", "a", 0, { warmup: true }), done("a1", "a", 1), set("a2", "a", 2), set("a3", "a", 3)];
    expect(currentSetId(rows)).toBe("a2");
  });

  it("si hay un hueco sin hacer en medio, es esa y no la última", () => {
    const rows = [done("a1", "a", 0), set("a2", "a", 1), done("a3", "a", 2)];
    expect(currentSetId(rows)).toBe("a2");
  });

  it("ninguna si todo está hecho o solo hay calentamientos", () => {
    expect(currentSetId([done("a1", "a", 0)])).toBeNull();
    expect(currentSetId([set("w", "a", 0, { warmup: true })])).toBeNull();
    expect(currentSetId([])).toBeNull();
  });
});
