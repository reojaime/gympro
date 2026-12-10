import { describe, expect, it } from "vitest";
import type { Exercise } from "../src/features/exercises/catalog";
import { parseImport, type ImportDraft } from "../src/features/routines/import/parse";
import { checkImport, initialChoices, choiceKey } from "../src/features/routines/import/plan";
import { importSchema } from "../src/features/routines/import/schema";

const exercise = (id: string, name: string, extra: Partial<Exercise> = {}): Exercise => ({
  id,
  name,
  primary_muscle: "chest",
  secondary_muscles: [],
  equipment: "barbell",
  load_type: "external",
  custom: false,
  favorite: false,
  ...extra,
});
const PRESS = "11111111-1111-4111-8111-111111111111";
const OWN = "22222222-2222-4222-8222-222222222222";
const ROUTINE = "33333333-3333-4333-8333-333333333333";
const NEW = "44444444-4444-4444-8444-444444444444";
const exercises = [
  exercise(PRESS, "Press de banca con barra"),
  exercise(OWN, "Mi remo", { custom: true }),
];

function draft(items: object[]): ImportDraft {
  const result = parseImport(
    JSON.stringify({
      format: "gympro.routine",
      version: 1,
      name: "Rutina",
      days: [{ name: "Lunes", exercises: items }],
    }),
  );
  if (!result.ok) throw new Error(result.error);
  return result.draft;
}
const full = { sets: 3, reps_min: 8, reps_max: 12 };
const messages = (result: ReturnType<typeof checkImport>) =>
  result.errors.map((error) => error.message).join(" ");

describe("preparar lo que se va a guardar", () => {
  it("usa el ejercicio que ya existe, con su identificador de siempre", () => {
    const d = draft([{ name: "Bench Press", ...full, weight_kg: "62,5" }, { name: "Mi remo", ...full }]);
    const result = checkImport(d, initialChoices(d, exercises), exercises, ROUTINE);
    expect(result.errors).toEqual([]);
    expect(result.payload?.new_exercises).toEqual([]);
    expect(result.payload?.days[0].exercises).toEqual([
      {
        exercise_id: PRESS,
        custom: false,
        target_sets: 3,
        target_reps_min: 8,
        target_reps_max: 12,
        target_weight_kg: 62.5,
        rest_seconds: 90,
        target_rir: null,
        target_rpe: null,
        notes: "",
      },
      expect.objectContaining({ exercise_id: OWN, custom: true, target_weight_kg: null }),
    ]);
    expect(importSchema.safeParse(result.payload).success).toBe(true);
  });

  it("no deja guardar mientras quede un ejercicio sin decidir", () => {
    const d = draft([{ name: "Sentadilla rara", ...full }]);
    const result = checkImport(d, initialChoices(d, exercises), exercises, ROUTINE);
    expect(result.payload).toBeUndefined();
    expect(result.errors).toEqual([{ at: "0.0", message: expect.stringContaining("Elige") }]);
  });

  it("señala cada dato que falta o está mal, sin inventarlo", () => {
    const d = draft([{ name: "Bench Press" }, { name: "Bench Press", ...full, reps_max: 2, rir: 20 }]);
    const result = checkImport(d, initialChoices(d, exercises), exercises, ROUTINE);
    expect(result.payload).toBeUndefined();
    expect(result.errors.map((error) => error.at)).toContain("0.0");
    expect(result.errors.map((error) => error.at)).toContain("0.1");
    expect(messages(result)).toMatch(/Series/);
    expect(messages(result)).toMatch(/RIR/);
  });

  it("crea una sola vez el ejercicio nuevo aunque salga varias veces", () => {
    const d = draft([{ name: "Landmine press", ...full }, { name: "landmine PRESS", ...full }]);
    const choices = initialChoices(d, exercises);
    const key = choiceKey(d.days[0].exercises[0]);
    expect(Object.keys(choices)).toEqual([key]);
    choices[key] = {
      type: "new",
      id: NEW,
      name: "Press en landmine",
      primary_muscle: "shoulders",
      equipment: "barbell",
      load_type: "external",
    };
    const result = checkImport(d, choices, exercises, ROUTINE);
    expect(result.payload?.new_exercises).toHaveLength(1);
    expect(result.payload?.days[0].exercises.map((item) => item.exercise_id)).toEqual([NEW, NEW]);
    expect(importSchema.safeParse(result.payload).success).toBe(true);
  });

  it("pide músculo y material antes de crear un ejercicio", () => {
    const d = draft([{ name: "Landmine press", ...full }]);
    const choices = initialChoices(d, exercises);
    choices[choiceKey(d.days[0].exercises[0])] = {
      type: "new",
      id: NEW,
      name: "Landmine press",
      primary_muscle: "",
      equipment: "",
      load_type: "external",
    };
    expect(messages(checkImport(d, choices, exercises, ROUTINE))).toMatch(/músculo/);
  });

  it("deja fuera lo que se decide omitir, y exige que quede algo", () => {
    const d = draft([{ name: "Bench Press", ...full }, { name: "Cardio suave" }]);
    const choices = initialChoices(d, exercises);
    choices[choiceKey(d.days[0].exercises[1])] = { type: "skip" };
    const result = checkImport(d, choices, exercises, ROUTINE);
    expect(result.payload?.days[0].exercises).toHaveLength(1);
    choices[choiceKey(d.days[0].exercises[0])] = { type: "skip" };
    expect(messages(checkImport(d, choices, exercises, ROUTINE))).toMatch(/ningún ejercicio/);
  });

  it("exige un nombre de rutina válido", () => {
    const d = { ...draft([{ name: "Bench Press", ...full }]), name: "x".repeat(81) };
    const result = checkImport(d, initialChoices(d, exercises), exercises, ROUTINE);
    expect(result.errors).toEqual([{ at: "name", message: expect.stringContaining("largo") }]);
  });

  it("el servidor rechaza campos inesperados y valores fuera de rango", () => {
    const d = draft([{ name: "Bench Press", ...full }]);
    const { payload } = checkImport(d, initialChoices(d, exercises), exercises, ROUTINE);
    type Loose = Record<string, unknown> & {
      days: { exercises: Record<string, unknown>[] }[];
    };
    const bad = (change: (copy: Loose) => void) => {
      const copy = structuredClone(payload) as unknown as Loose;
      change(copy);
      return importSchema.safeParse(copy).success;
    };
    expect(bad((p) => (p.user_id = ROUTINE))).toBe(false);
    expect(bad((p) => (p.days[0].exercises[0].user_id = ROUTINE))).toBe(false);
    expect(bad((p) => (p.days[0].exercises[0].target_sets = 21))).toBe(false);
    expect(bad((p) => (p.days[0].exercises[0].target_sets = "3"))).toBe(false);
    expect(bad((p) => (p.days[0].exercises[0].exercise_id = "x"))).toBe(false);
    expect(bad((p) => (p.days = Array(15).fill(p.days[0])))).toBe(false);
    expect(bad((p) => (p.name = " "))).toBe(false);
  });
});
