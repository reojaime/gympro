import { describe, expect, it } from "vitest";
import { filterExercises, type Exercise } from "../src/features/exercises/catalog";
import { exerciseSchema } from "../src/features/exercises/validation";
import { moveItem, targetSchema } from "../src/features/routines/validation";

const exercise = (name: string, extra: Partial<Exercise> = {}): Exercise => ({
  id: name,
  name,
  primary_muscle: "chest",
  secondary_muscles: [],
  equipment: "barbell",
  load_type: "external",
  custom: false,
  favorite: false,
  ...extra,
});

describe("buscar ejercicios", () => {
  const list = [
    exercise("Press de banca", { secondary_muscles: ["triceps"] }),
    exercise("Curl de bíceps", { primary_muscle: "biceps", equipment: "dumbbell" }),
    exercise("Sentadilla", { primary_muscle: "quadriceps", favorite: true }),
  ];
  const find = (filters: Partial<Parameters<typeof filterExercises>[1]>) =>
    filterExercises(list, { query: "", muscle: "", equipment: "", favorites: false, ...filters }).map(
      (item) => item.name,
    );

  it("pone los favoritos primero y el resto por orden alfabético", () => {
    expect(find({})).toEqual(["Sentadilla", "Curl de bíceps", "Press de banca"]);
  });

  it("ignora tildes, mayúsculas y el orden de las palabras", () => {
    expect(find({ query: "BICEPS curl" })).toEqual(["Curl de bíceps"]);
  });

  it("filtra por músculo principal o secundario, equipo y favoritos", () => {
    expect(find({ muscle: "triceps" })).toEqual(["Press de banca"]);
    expect(find({ equipment: "dumbbell" })).toEqual(["Curl de bíceps"]);
    expect(find({ favorites: true })).toEqual(["Sentadilla"]);
  });
});

describe("objetivos de un ejercicio", () => {
  const valid = {
    target_sets: "3",
    target_reps_min: "8",
    target_reps_max: "12",
    target_weight_kg: "62,5",
    rest_seconds: "90",
    target_rir: "",
    target_rpe: "",
    notes: "",
  };

  it("admite coma decimal y campos opcionales vacíos", () => {
    expect(targetSchema.parse(valid)).toMatchObject({
      target_weight_kg: 62.5,
      target_rir: null,
      target_rpe: null,
    });
  });

  it.each([
    { target_sets: "0" },
    { target_sets: "2,5" },
    { target_sets: "" },
    { target_reps_max: "5" },
    { target_weight_kg: "-1" },
    { target_weight_kg: "abc" },
    { target_rpe: "11" },
    { rest_seconds: "4000" },
  ])("rechaza %o", (change) => {
    expect(targetSchema.safeParse({ ...valid, ...change }).success).toBe(false);
  });
});

describe("ordenar", () => {
  it("sube y baja sin salirse de la lista", () => {
    expect(moveItem(["a", "b", "c"], "b", "up")).toEqual(["b", "a", "c"]);
    expect(moveItem(["a", "b", "c"], "b", "down")).toEqual(["a", "c", "b"]);
    expect(moveItem(["a", "b"], "a", "up")).toEqual(["a", "b"]);
    expect(moveItem(["a", "b"], "b", "down")).toEqual(["a", "b"]);
    expect(moveItem(["a", "b"], "x", "down")).toEqual(["a", "b"]);
  });
});

describe("ejercicio personalizado", () => {
  it("exige nombre y valores conocidos", () => {
    const base = {
      name: "Mío",
      primary_muscle: "back",
      secondary_muscles: [],
      equipment: "cable",
      load_type: "external",
    };
    expect(exerciseSchema.safeParse(base).success).toBe(true);
    expect(exerciseSchema.safeParse({ ...base, name: "  " }).success).toBe(false);
    expect(exerciseSchema.safeParse({ ...base, primary_muscle: "cuello" }).success).toBe(false);
  });
});
