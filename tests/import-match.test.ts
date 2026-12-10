import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { Exercise } from "../src/features/exercises/catalog";
import { ALIASES } from "../src/features/routines/import/aliases";
import { exerciseKey, matchExercise } from "../src/features/routines/import/match";
import { parseImport } from "../src/features/routines/import/parse";

// La biblioteca real, leída de la migración que la crea.
const sql = readFileSync(
  new URL("../supabase/migrations/20261209200740_exercise_library.sql", import.meta.url),
  "utf8",
);
const library = [
  ...sql.matchAll(/\('([a-z0-9-]+)', '([^']+)', '(\w+)', '\{[^}]*\}', '(\w+)', '(\w+)'\)/g),
].map(
  ([, slug, name, muscle, equipment, load]) =>
    ({
      id: slug,
      name,
      primary_muscle: muscle,
      secondary_muscles: [],
      equipment,
      load_type: load,
      custom: false,
      favorite: false,
    }) as Exercise,
);

const match = (name: string, hints: Partial<Parameters<typeof matchExercise>[0]> = {}) =>
  matchExercise({ name, load_type: null, equipment: null, ...hints }, library);
const exact = (id: string) => ({ status: "exact", id, candidates: [id] });

describe("reconocer ejercicios", () => {
  it("parte de la biblioteca completa", () => {
    expect(library).toHaveLength(89);
  });

  it("reconoce el nombre sin distinguir mayúsculas, tildes ni signos", () => {
    expect(match("Press de banca con barra")).toEqual(exact("press-banca-barra"));
    expect(match("  PRESS DE BANCA CON BARRA ")).toEqual(exact("press-banca-barra"));
    expect(match("jalon al pecho")).toEqual(exact("jalon-al-pecho"));
    expect(match("Aperturas en maquina contractora")).toEqual(exact("aperturas-maquina"));
  });

  it.each([
    ["Bench Press", "press-banca-barra"],
    ["Barbell Squat", "sentadilla-barra"],
    ["Lat Pulldown", "jalon-al-pecho"],
    ["Romanian Deadlift", "peso-muerto-rumano"],
    ["Dumbbell Bench Press", "press-banca-mancuernas"],
    ["Pull-ups", "dominadas"],
    ["Assisted Pull-Up", "dominadas-asistidas"],
    ["Smith Machine Squat", "sentadilla-multipower"],
    ["Hip Thrust", "hip-thrust"],
    ["Press banca", "press-banca-barra"],
    ["Dumbbell Romanian Deadlift", "peso-muerto-rumano-mancuernas"],
  ])("reconoce el alias «%s»", (name, id) => {
    expect(match(name)).toEqual(exact(id));
  });

  it.each(["Sentadilla", "Squat", "Curl", "Shoulder Press", "Leg Curl", "Sentadilla en máquina"])(
    "no decide solo con «%s»: propone varios",
    (name) => {
      const result = match(name);
      expect(result.status).toBe("doubtful");
      expect(result.candidates.length).toBeGreaterThan(1);
    },
  );

  it("pide confirmación si el material o el tipo de carga no cuadran", () => {
    const dumbbell = match("Bench Press", { equipment: "dumbbell" });
    expect(dumbbell.status).toBe("doubtful");
    expect(dumbbell.candidates).toContain("press-banca-mancuernas");

    const assisted = match("Dominadas", { load_type: "assisted" });
    expect(assisted.status).toBe("doubtful");
    expect(assisted.candidates).toContain("dominadas-asistidas");
  });

  it("no propone nada para lo que no se parece a nada", () => {
    expect(match("Natación sincronizada")).toEqual({ status: "unknown", candidates: [] });
    expect(match("")).toEqual({ status: "unknown", candidates: [] });
  });

  it("reconoce los ejercicios propios y pregunta si se llaman como uno de la biblioteca", () => {
    const own = { ...library[0], id: "propio", name: "Press en landmine", custom: true };
    expect(
      matchExercise({ name: "press en LANDMINE", load_type: null, equipment: null }, [
        ...library,
        own,
      ]),
    ).toEqual(exact("propio"));
    const twin = { ...own, name: "Dominadas" };
    const result = matchExercise({ name: "Dominadas", load_type: null, equipment: null }, [
      ...library,
      twin,
    ]);
    expect(result.status).toBe("doubtful");
    expect(result.candidates).toEqual(expect.arrayContaining(["propio", "dominadas"]));
  });

  it("cada alias apunta a un ejercicio real y no sirve para dos distintos", () => {
    const names = new Set(library.map((exercise) => exercise.name));
    const seen = new Map<string, string>(
      library.map((exercise) => [exerciseKey(exercise.name), exercise.name]),
    );
    for (const [name, aliases] of Object.entries(ALIASES)) {
      expect(names).toContain(name);
      for (const alias of aliases) {
        const key = exerciseKey(alias);
        expect([alias, seen.get(key) ?? name]).toEqual([alias, name]);
        seen.set(key, name);
      }
    }
  });
});

describe("ejemplos de la documentación", () => {
  it.each(["rutina-ejemplo.json", "rutina-ejemplo.csv"])(
    "%s se lee y se reconoce entero salvo el ejercicio que no está en la biblioteca",
    (file) => {
      const result = parseImport(
        readFileSync(new URL(`../docs/ejemplos/${file}`, import.meta.url), "utf8"),
      );
      if (!result.ok) throw new Error(result.error);
      const items = result.draft.days.flatMap((day) => day.exercises);
      expect(items).toHaveLength(6);
      expect(items.filter((item) => matchExercise(item, library).status !== "exact")).toEqual([
        expect.objectContaining({ name: "Press en landmine" }),
      ]);
    },
  );
});
