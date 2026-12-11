import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { Exercise } from "../src/features/exercises/catalog";
import { ALIASES, GENERIC } from "../src/features/routines/import/aliases";
import { exerciseKey, matchExercise } from "../src/features/routines/import/match";
import { parseImport } from "../src/features/routines/import/parse";

// La biblioteca real, leída de las migraciones que la crean.
const sql = ["20261209200740_exercise_library", "20261210202826_more_exercises"]
  .map((name) => readFileSync(new URL(`../supabase/migrations/${name}.sql`, import.meta.url), "utf8"))
  .join("\n");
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

const LATERAL = [
  "elevaciones-laterales",
  "elevaciones-laterales-polea",
  "elevaciones-laterales-maquina",
];
const SHOULDER = [
  "press-militar-barra",
  "press-hombro-mancuernas",
  "press-hombro-maquina",
  "press-hombro-multipower",
];

describe("reconocer ejercicios", () => {
  it("parte de la biblioteca completa", () => {
    expect(library).toHaveLength(158);
  });

  it("no repite ningún ejercicio ni pisa el nombre o alias de otro", () => {
    expect(new Set(library.map((e) => e.id)).size).toBe(library.length);
    const owners = new Map<string, string>();
    const clashes: string[] = [];
    for (const { name } of library) {
      for (const other of [name, ...(Object.hasOwn(ALIASES, name) ? ALIASES[name] : [])]) {
        const key = exerciseKey(other);
        const owner = owners.get(key);
        if (owner && owner !== name) clashes.push(`${other}: ${owner} / ${name}`);
        owners.set(key, name);
      }
    }
    const generic = Object.keys(GENERIC).filter((name) => owners.has(exerciseKey(name)));
    expect({ clashes, generic }).toEqual({ clashes: [], generic: [] });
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
    ["Barbell Hip Thrust", "hip-thrust"],
    ["Cable Lateral Raise", "elevaciones-laterales-polea"],
    ["Barbell Overhead Press", "press-militar-barra"],
    ["Press banca", "press-banca-barra"],
    ["Dumbbell Romanian Deadlift", "peso-muerto-rumano-mancuernas"],
    ["Chin-ups", "dominadas-supinas"],
    ["EZ Bar Curl", "curl-barra-z"],
    ["Pendulum Squat", "sentadilla-pendulo"],
    ["Walking Lunges", "zancadas-caminando"],
    ["Smith Machine Hip Thrust", "hip-thrust-multipower"],
    ["Dumbbell Preacher Curl", "curl-scott-mancuerna"],
    ["Trap Bar Deadlift", "peso-muerto-hexagonal"],
    ["Machine Lateral Raise", "elevaciones-laterales-maquina"],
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

  it.each([
    ["Hip Thrust", ["hip-thrust", "hip-thrust-maquina", "hip-thrust-multipower"]],
    ["Lateral Raise", LATERAL],
    ["Lateral Raises", LATERAL],
    ["Elevaciones laterales", LATERAL],
    ["Overhead Press", SHOULDER],
    ["Military Press", SHOULDER],
    ["Press militar", SHOULDER],
    ["Dips", ["fondos-paralelas", "fondos-banco", "fondos-maquina", "fondos-asistidos"]],
    ["Cable Kickback", ["patada-gluteo-polea", "patada-triceps"]],
    ["Rear Delt Fly", ["pajaros-mancuernas", "reverse-pec-deck", "pajaros-polea"]],
    ["Pájaros", ["pajaros-mancuernas", "reverse-pec-deck", "pajaros-polea"]],
    ["Preacher Curl", ["curl-predicador", "curl-scott-mancuerna"]],
    ["Crunch", ["crunch", "crunch-polea", "crunch-maquina"]],
    ["Crunches", ["crunch", "crunch-polea", "crunch-maquina"]],
    [
      "Incline Bench Press",
      [
        "press-inclinado-barra",
        "press-inclinado-mancuernas",
        "press-inclinado-maquina",
        "press-inclinado-multipower",
      ],
    ],
    ["Bent Over Row", ["remo-barra", "remo-mancuerna"]],
  ])("«%s» vale para varios ejercicios: pregunta y los ofrece todos", (name, ids) => {
    const result = match(name);
    expect(result.status).toBe("doubtful");
    expect(result.candidates.slice(0, ids.length).sort()).toEqual([...ids].sort());
  });

  it("si la IA dice el material, ese se ofrece el primero, pero sigue decidiendo la persona", () => {
    const result = match("Hip Thrust", { equipment: "machine" });
    expect(result.status).toBe("doubtful");
    expect(result.candidates[0]).toBe("hip-thrust-maquina");
  });

  it("un ejercicio propio con ese nombre exacto sí se reconoce", () => {
    const own = { ...library[0], id: "propio", name: "Hip thrust", custom: true };
    expect(
      matchExercise({ name: "Hip Thrust", load_type: null, equipment: null }, [...library, own]),
    ).toEqual(exact("propio"));
  });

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
    // Un nombre genérico no puede ser a la vez el alias de un ejercicio concreto.
    for (const [generic, variants] of Object.entries(GENERIC)) {
      expect([generic, seen.get(exerciseKey(generic))]).toEqual([generic, undefined]);
      expect(variants.length).toBeGreaterThan(1);
      for (const variant of variants) expect(names).toContain(variant);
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
