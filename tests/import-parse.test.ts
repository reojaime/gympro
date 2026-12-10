import { describe, expect, it } from "vitest";
import { MAX_BYTES, parseImport } from "../src/features/routines/import/parse";

const exercise = {
  name: "Press de banca con barra",
  sets: 4,
  reps_min: 6,
  reps_max: 10,
  weight_kg: 62.5,
  rest_seconds: 120,
  rir: 2,
  rpe: null,
  notes: "Pausa abajo",
};
const routine = (extra: object = {}) => ({
  format: "gympro.routine",
  version: 1,
  name: "Torso y pierna",
  notes: "",
  days: [{ name: "Día 1 - Torso", exercises: [exercise] }],
  ...extra,
});
const json = (value: unknown) => JSON.stringify(value);

function draftOf(text: string) {
  const result = parseImport(text);
  if (!result.ok) throw new Error(result.error);
  return result.draft;
}
const errorOf = (text: string) => {
  const result = parseImport(text);
  return result.ok ? "" : result.error;
};

describe("importar JSON", () => {
  it("lee una rutina completa y conserva los decimales", () => {
    const draft = draftOf(json(routine()));
    expect(draft.name).toBe("Torso y pierna");
    expect(draft.days).toHaveLength(1);
    expect(draft.days[0].exercises[0].name).toBe("Press de banca con barra");
    expect(draft.days[0].exercises[0].targets).toEqual({
      target_sets: "4",
      target_reps_min: "6",
      target_reps_max: "10",
      target_weight_kg: "62.5",
      rest_seconds: "120",
      target_rir: "2",
      target_rpe: "",
      notes: "Pausa abajo",
    });
    expect(draft.warnings).toEqual([]);
  });

  it("admite la respuesta de una IA con bloque de código y texto alrededor", () => {
    const answer = `¡Claro! Aquí tienes tu rutina:\n\n\`\`\`json\n${json(routine())}\n\`\`\`\n\n¡Ánimo!`;
    expect(draftOf(answer).name).toBe("Torso y pierna");
    expect(draftOf(`\`\`\`\n${json(routine())}\n\`\`\``).name).toBe("Torso y pierna");
    expect(draftOf(`﻿${json(routine())}`).name).toBe("Torso y pierna");
  });

  it("lee varios días y varios ejercicios en orden", () => {
    const draft = draftOf(
      json(
        routine({
          days: [
            { name: "A", exercises: [exercise, { ...exercise, name: "Dominadas" }] },
            { name: "B", exercises: [{ ...exercise, name: "Sentadilla con barra" }] },
          ],
        }),
      ),
    );
    expect(draft.days.map((day) => day.name)).toEqual(["A", "B"]);
    expect(draft.days[0].exercises.map((item) => item.name)).toEqual([
      "Press de banca con barra",
      "Dominadas",
    ]);
  });

  it("deja vacío lo que no viene: no inventa pesos, repeticiones ni descansos", () => {
    const draft = draftOf(
      json(routine({ days: [{ name: "A", exercises: [{ name: "Dominadas" }] }] })),
    );
    expect(draft.days[0].exercises[0].targets).toEqual({
      target_sets: "",
      target_reps_min: "",
      target_reps_max: "",
      target_weight_kg: "",
      rest_seconds: "",
      target_rir: "",
      target_rpe: "",
      notes: "",
    });
  });

  it("entiende las repeticiones fijas o como rango en un solo campo", () => {
    const targets = (reps: unknown) =>
      draftOf(
        json(routine({ days: [{ name: "A", exercises: [{ name: "X", sets: 3, reps }] }] })),
      ).days[0].exercises[0].targets;
    expect(targets(8)).toMatchObject({ target_reps_min: "8", target_reps_max: "8" });
    expect(targets("8-12")).toMatchObject({ target_reps_min: "8", target_reps_max: "12" });
  });

  it("guarda en las notas de la rutina las notas de cada día", () => {
    const draft = draftOf(
      json(
        routine({
          notes: "Descarga cada 6 semanas",
          days: [{ name: "Pierna", notes: "Calienta 10 minutos", exercises: [exercise] }],
        }),
      ),
    );
    expect(draft.notes).toBe("Descarga cada 6 semanas\n\nPierna: Calienta 10 minutos");
    expect(draft.warnings.join(" ")).toContain("notas de la rutina");
  });

  it("no descarta en silencio lo que GYMPRO no admite: lo anota y avisa", () => {
    const item = draftOf(
      json(
        routine({
          days: [{ name: "A", exercises: [{ ...exercise, tempo: "3-1-1", superset: true }] }],
        }),
      ),
    ).days[0].exercises[0];
    expect(item.targets.notes).toContain("tempo: 3-1-1");
    expect(item.targets.notes).toContain("superset: true");
    expect(item.warnings.join(" ")).toContain("tempo");
  });

  it("avisa de las técnicas escritas en las notas", () => {
    const item = draftOf(
      json(
        routine({
          days: [
            { name: "A", exercises: [{ ...exercise, notes: "Última serie en drop set al fallo" }] },
          ],
        }),
      ),
    ).days[0].exercises[0];
    expect(item.warnings.join(" ")).toMatch(/drop set/i);
    expect(item.targets.notes).toBe("Última serie en drop set al fallo");
  });

  it("ignora propietarios, identificadores y permisos que vengan en el archivo", () => {
    const text = json(
      routine({
        user_id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
        id: "x",
        role: "admin",
        days: [
          {
            name: "A",
            routine_id: "x",
            exercises: [{ ...exercise, exercise_id: "x", owner: "otra", password: "secreta" }],
          },
        ],
      }),
    );
    const draft = draftOf(text);
    expect(JSON.stringify(draft.days)).not.toMatch(/bbbbbbbb|admin|secreta|otra/);
    expect(draft.notes).toBe("");
    expect(draft.warnings.join(" ")).toContain("user_id");
    expect(draft.days[0].exercises[0].targets.notes).toBe("Pausa abajo");
  });

  it("trata el HTML como texto y quita caracteres de control", () => {
    const draft = draftOf(json(routine({ name: "<script>alert(1)</script>\u0000\u0007" })));
    expect(draft.name).toBe("<script>alert(1)</script>");
  });

  it("reconoce el tipo de carga, el músculo y el material, también en español", () => {
    const item = draftOf(
      json(
        routine({
          days: [
            {
              name: "A",
              exercises: [{ ...exercise, load_type: "asistido", muscle: "back", equipment: "Máquina" }],
            },
          ],
        }),
      ),
    ).days[0].exercises[0];
    expect(item).toMatchObject({ load_type: "assisted", muscle: "back", equipment: "machine" });
  });

  it("rechaza lo que no es una rutina de GYMPRO, con un motivo claro", () => {
    expect(errorOf("")).toMatch(/Pega/);
    expect(errorOf("hola")).toMatch(/JSON/);
    expect(errorOf('{"format": "gympro.routine", ')).toMatch(/JSON/);
    expect(errorOf("[1, 2]")).toBeTruthy();
    expect(errorOf(json({ name: "x" }))).toMatch(/gympro\.routine/);
    expect(errorOf(json(routine({ version: 2 })))).toMatch(/versión/);
    expect(errorOf(json(routine({ days: [] })))).toMatch(/días/);
    expect(errorOf(json(routine({ days: "lunes" })))).toMatch(/días/);
    expect(errorOf(json(routine({ days: [null] })))).toBeTruthy();
    expect(errorOf(json(routine({ days: [{ name: "A", exercises: {} }] })))).toMatch(/ejercicios/);
    expect(errorOf(json(routine({ days: [{ name: "A", exercises: ["press"] }] })))).toBeTruthy();
  });

  it("pone límites de tamaño, días y ejercicios", () => {
    expect(errorOf("x".repeat(MAX_BYTES + 1))).toMatch(/grande/);
    const day = { name: "A", exercises: [exercise] };
    expect(errorOf(json(routine({ days: Array(15).fill(day) })))).toMatch(/14/);
    expect(errorOf(json(routine({ days: [{ name: "A", exercises: Array(41).fill(exercise) }] })))).toMatch(
      /40/,
    );
  });
});

describe("importar CSV", () => {
  const header = "rutina,dia,ejercicio,series,reps_min,reps_max,peso_kg,descanso_s,rir,rpe,notas";

  it("lee días, ejercicios, comillas y campos vacíos", () => {
    const draft = draftOf(
      [
        header,
        "Torso y pierna,Día 1,Press de banca con barra,4,6,10,60,120,2,,",
        'Torso y pierna,Día 1,Dominadas,3,6,10,,120,2,,"Agarre ancho, sin ""impulso"""',
        "Torso y pierna,Día 2,Sentadilla con barra,5,5,5,80,180,,8,",
      ].join("\r\n"),
    );
    expect(draft.name).toBe("Torso y pierna");
    expect(draft.days.map((day) => [day.name, day.exercises.length])).toEqual([
      ["Día 1", 2],
      ["Día 2", 1],
    ]);
    expect(draft.days[0].exercises[1].targets).toMatchObject({
      target_weight_kg: "",
      notes: 'Agarre ancho, sin "impulso"',
    });
    expect(draft.days[1].exercises[0].targets.target_rpe).toBe("8");
  });

  it("admite el punto y coma de Excel en español con coma decimal", () => {
    const draft = draftOf(
      "Rutina;Día;Ejercicio;Series;Reps_min;Reps_max;Peso_kg\nA;Lunes;Remo con barra;3;8;10;42,5\n",
    );
    expect(draft.days[0].exercises[0].targets.target_weight_kg).toBe("42,5");
  });

  it("rechaza un CSV sin las columnas necesarias, con varias rutinas o mal cerrado", () => {
    expect(errorOf("rutina,dia,ejercicio\nA,B,C")).toMatch(/series/);
    expect(errorOf(`${header}\nA,L,X,3,8,10\nB,L,Y,3,8,10`)).toMatch(/una sola rutina/);
    expect(errorOf(`${header}\nA,L,"X,3,8,10`)).toMatch(/comillas/);
    expect(errorOf(header)).toMatch(/ejercicio/);
  });
});
