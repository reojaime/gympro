import { describe, expect, it } from "vitest";
import { calendarMonth } from "@/features/stats/calendar";
import {
  historyHref,
  instantRange,
  parseFilters,
  wrongExportFilter,
} from "@/features/stats/filters";
import {
  defaultMetric,
  estimatedOneRm,
  points,
  previousText,
  ticks,
  since,
  supportsOneRm,
  weightsUsed,
  type StatSession,
} from "@/features/stats/evolution";
import { toCsv, toJson, type ExportWorkout } from "@/features/stats/export";
import {
  addDays,
  addMonths,
  dayKey,
  isDay,
  isMonth,
  monthWeeks,
  safeTimeZone,
  startOfDay,
  weekStart,
} from "@/lib/dates";

const MADRID = "Europe/Madrid";

describe("fechas en la zona horaria de la persona", () => {
  it("el mismo instante cae en días distintos según la zona, incluso de año", () => {
    expect(dayKey("2026-12-31T23:30:00Z", MADRID)).toBe("2027-01-01");
    expect(dayKey("2026-12-31T23:30:00Z", "America/Bogota")).toBe("2026-12-31");
  });

  it("la medianoche local respeta invierno, verano y el día del cambio de hora", () => {
    const midnight = (day: string) => startOfDay(day, MADRID).toISOString();
    expect(midnight("2027-01-01")).toBe("2026-12-31T23:00:00.000Z");
    expect(midnight("2026-07-01")).toBe("2026-06-30T22:00:00.000Z");
    expect(midnight("2026-03-29")).toBe("2026-03-28T23:00:00.000Z");
    expect(midnight("2026-03-30")).toBe("2026-03-29T22:00:00.000Z");
    expect(startOfDay("2026-07-01", "America/Bogota").toISOString()).toBe(
      "2026-07-01T05:00:00.000Z",
    );
  });

  it("suma días y meses cruzando años y bisiestos", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2028-02-28", 1)).toBe("2028-02-29");
    expect(addMonths("2026-12", 1)).toBe("2027-01");
    expect(addMonths("2026-01", -1)).toBe("2025-12");
  });

  it("las semanas empiezan en lunes y cubren el mes completo", () => {
    expect(weekStart("2027-01-01")).toBe("2026-12-28");
    expect(weekStart("2026-12-28")).toBe("2026-12-28");
    const weeks = monthWeeks("2026-12");
    expect(weeks.every((week) => week.length === 7)).toBe(true);
    expect(weeks[0][0]).toBe("2026-11-30");
    expect(weeks.at(-1)![6]).toBe("2027-01-03");
  });

  it("rechaza zonas, días y meses inventados", () => {
    expect(safeTimeZone("America/Bogota")).toBe("America/Bogota");
    expect(safeTimeZone("Marte/Base")).toBe(MADRID);
    expect(safeTimeZone(undefined)).toBe(MADRID);
    expect(isDay("2026-02-30")).toBe(false);
    expect(isDay("2026-02-28")).toBe(true);
    expect(isMonth("2026-13")).toBe(false);
    expect(isMonth("2026-12")).toBe(true);
  });
});

const set = (weight: number | null, reps: number, warmup = false) => ({ weight, reps, warmup });
const sessions: StatSession[] = [
  { sessionId: "c", at: "2026-06-05T10:00:00Z", sets: [set(70, 2)] },
  { sessionId: "a", at: "2026-01-05T10:00:00Z", sets: [set(60, 8), set(65, 3), set(100, 1, true)] },
  { sessionId: "b", at: "2026-03-05T10:00:00Z", sets: [set(60, 10), set(62.5, 5)] },
];
const values = (list: { value: number }[]) => list.map((point) => point.value);

describe("datos de los gráficos", () => {
  it("sin registros no inventa puntos; con uno, enseña ese", () => {
    expect(points([], "external", "weight")).toEqual([]);
    expect(points(sessions.slice(0, 1), "external", "weight")).toHaveLength(1);
  });

  it("peso máximo y repeticiones por sesión, en orden y sin calentamientos", () => {
    expect(values(points(sessions, "external", "weight"))).toEqual([65, 62.5, 70]);
    expect(points(sessions, "external", "weight")[0]).toMatchObject({ sessionId: "a", reps: 3 });
    expect(values(points(sessions, "external", "reps"))).toEqual([8, 10, 2]);
  });

  it("repeticiones con un peso concreto: solo los días en que se usó", () => {
    expect(values(points(sessions, "external", "repsAtWeight", 60))).toEqual([8, 10]);
    expect(weightsUsed(sessions, "external")).toEqual([70, 65, 62.5, 60]);
  });

  it("asistido toma la menor ayuda; con peso corporal, vacío es sin lastre", () => {
    const assisted = [{ sessionId: "x", at: "2026-01-01T10:00:00Z", sets: [set(30, 8), set(25, 5)] }];
    expect(values(points(assisted, "assisted", "weight"))).toEqual([25]);
    const body = [{ sessionId: "y", at: "2026-01-01T10:00:00Z", sets: [set(null, 12), set(5, 6)] }];
    expect(values(points(body, "bodyweight", "weight"))).toEqual([5]);
    expect(values(points(body, "bodyweight", "reps"))).toEqual([12]);
  });

  it("con peso corporal el gráfico abre en repeticiones salvo que lo normal sea usar lastre", () => {
    const body = (...weights: (number | null)[]) =>
      weights.map((weight, i) => ({
        sessionId: String(i),
        at: `2026-01-0${i + 1}T10:00:00Z`,
        sets: [set(weight, 8)],
      }));
    expect(defaultMetric(body(null, null, 10), "bodyweight")).toBe("reps");
    expect(defaultMetric(body(null, 10), "bodyweight")).toBe("reps");
    expect(defaultMetric(body(5, 10, null), "bodyweight")).toBe("weight");
    expect(defaultMetric(sessions, "external")).toBe("weight");
  });

  it("un peso desconocido no cuenta como cero", () => {
    const unknown = [{ sessionId: "z", at: "2026-01-01T10:00:00Z", sets: [set(null, 8)] }];
    expect(points(unknown, "external", "weight")).toEqual([]);
  });

  it("el 1RM estimado solo con pocas repeticiones y carga que lo permita", () => {
    expect(estimatedOneRm(60, 8)).toBe(76);
    expect(estimatedOneRm(70, 1)).toBe(70);
    expect(estimatedOneRm(60, 11)).toBeNull();
    expect(estimatedOneRm(0, 5)).toBeNull();
    expect(values(points(sessions, "external", "oneRm"))[0]).toBe(76);
    expect(supportsOneRm("external", "barbell")).toBe(true);
    expect(supportsOneRm("external", "band")).toBe(false);
    expect(supportsOneRm("assisted", "machine")).toBe(false);
  });

  it("filtra por periodo usando fechas reales", () => {
    const all = points(sessions, "external", "weight");
    const now = new Date("2026-06-10T12:00:00Z");
    expect(since(all, 1, now).map((p) => p.sessionId)).toEqual(["c"]);
    expect(since(all, 3, now).map((p) => p.sessionId)).toEqual(["c"]);
    expect(since(all, 6, now)).toHaveLength(3);
    expect(since(all, null, now)).toHaveLength(3);
  });
});

const exported: ExportWorkout[] = [
  {
    startedAt: "2026-12-31T23:30:00Z",
    name: "Torso · Día 1",
    durationSeconds: 3600,
    notes: 'Bien, "fuerte"',
    exercises: [
      {
        name: "Press banca",
        loadType: "external",
        muscle: "chest",
        notes: "=SUMA(A1)",
        sets: [
          { weight: 62.5, reps: 8, rir: 2, rpe: null, warmup: false },
          { weight: 40, reps: 10, rir: null, rpe: null, warmup: true },
        ],
      },
    ],
  },
];

describe("exportación", () => {
  it("CSV: una fila por serie, fecha local y comillas correctas", () => {
    const csv = toCsv(exported, { timeZone: MADRID, notes: true });
    // La marca inicial permite a Excel leer las tildes (trim() la borraría).
    expect(csv.startsWith("\uFEFF")).toBe(true);
    const lines = csv.slice(1).trimEnd().split("\r\n");
    expect(lines).toHaveLength(3);
    expect(lines[0]).toBe(
      "fecha,hora,entrenamiento,ejercicio,tipo_de_carga,serie,calentamiento,peso_kg,repeticiones,rir,rpe,nota_ejercicio,nota_entrenamiento",
    );
    expect(lines[1]).toBe(
      '2027-01-01,00:30,Torso · Día 1,Press banca,peso levantado,1,no,62.5,8,2,,\'=SUMA(A1),"Bien, ""fuerte"""',
    );
    expect(lines[2]).toContain(",2,sí,40,10,,,");
  });

  it("sin notas, no salen ni las columnas ni los textos", () => {
    const csv = toCsv(exported, { timeZone: MADRID, notes: false });
    expect(csv).not.toContain("nota");
    expect(csv).not.toContain("fuerte");
    const json = toJson(exported, { timeZone: MADRID, notes: false });
    expect(json).not.toContain("fuerte");
    expect(json).not.toContain("SUMA");
  });

  it("JSON legible, sin identificadores ni datos de la cuenta", () => {
    const data = JSON.parse(toJson(exported, { timeZone: MADRID, notes: true }));
    expect(data.formato).toBe("gympro.historial");
    expect(data.entrenamientos[0]).toMatchObject({
      fecha: "2027-01-01",
      duracion_minutos: 60,
      notas: 'Bien, "fuerte"',
    });
    expect(data.entrenamientos[0].ejercicios[0].series[0]).toEqual({
      peso_kg: 62.5,
      repeticiones: 8,
      rir: 2,
      calentamiento: false,
    });
    expect(JSON.stringify(data)).not.toMatch(/"(id|user_id|email|session_id)"/);
  });
});

describe("calendario y frecuencia semanal", () => {
  const trained = (...instants: string[]) => instants.map((startedAt) => ({ startedAt }));

  it("coloca cada entrenamiento en su día local, también al cambiar de año", () => {
    const list = trained("2026-12-31T23:30:00Z", "2026-12-31T10:00:00Z", "2027-01-01T18:00:00Z");
    const january = calendarMonth(list, "2027-01", MADRID);
    expect(january).toMatchObject({ count: 2, daysTrained: 1 });
    const december = calendarMonth(list, "2026-12", MADRID);
    expect(december).toMatchObject({ count: 1, daysTrained: 1 });
    expect(calendarMonth(list, "2026-12", "America/Bogota").count).toBe(2);
  });

  it("la semana suma también los días del mes de al lado", () => {
    const list = trained("2026-12-29T10:00:00Z", "2027-01-02T10:00:00Z");
    const { weeks, count } = calendarMonth(list, "2027-01", MADRID);
    expect(count).toBe(1);
    expect(weeks[0].count).toBe(2);
    expect(weeks.slice(1).every((week) => week.count === 0)).toBe(true);
  });

  it("sin entrenamientos no marca ningún día", () => {
    const empty = calendarMonth([], "2026-02", MADRID);
    expect(empty).toMatchObject({ count: 0, daysTrained: 0 });
    expect(empty.weeks.flatMap((w) => w.days).every((d) => d.sessions.length === 0)).toBe(true);
  });
});

describe("filtros del historial", () => {
  const id = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";

  it("acepta lo válido y descarta lo inventado", () => {
    expect(
      parseFilters({ q: "  pierna ", ejercicio: id, rutina: "libre", pagina: "3" }),
    ).toEqual({ search: "pierna", exercise: id, routine: "libre", from: "", to: "", page: 3 });
    expect(
      parseFilters({ ejercicio: "x", rutina: "1 or 1=1", desde: "2026-02-30", pagina: "-2" }),
    ).toEqual({ search: "", exercise: "", routine: "", from: "", to: "", page: 1 });
  });

  it("ordena las fechas si vienen al revés", () => {
    expect(parseFilters({ desde: "2026-05-10", hasta: "2026-05-01" })).toMatchObject({
      from: "2026-05-01",
      to: "2026-05-10",
    });
  });

  it("el día final entra entero, en la hora local", () => {
    expect(instantRange({ from: "2026-12-01", to: "2026-12-31" }, MADRID)).toEqual({
      after: "2026-11-30T23:00:00.000Z",
      before: "2026-12-31T23:00:00.000Z",
    });
    expect(instantRange({ from: "", to: "" }, MADRID)).toEqual({ after: null, before: null });
  });

  it("los enlaces de página conservan los filtros", () => {
    const filters = parseFilters({ q: "a b", rutina: id, pagina: "2" });
    expect(historyHref(filters, 3)).toBe(`/historial?q=a+b&rutina=${id}&pagina=3`);
    expect(historyHref(parseFilters({}), 1)).toBe("/historial");
  });
});

describe("filtros al exportar", () => {
  it("una fecha mal escrita se rechaza en vez de exportarlo todo", () => {
    for (const bad of ["2026-02-30", "ayer", "01/05/2026", "2026-5-1", "2026-13-01"]) {
      expect(wrongExportFilter({ desde: bad })).toBe(true);
      expect(wrongExportFilter({ desde: "2026-01-01", hasta: bad })).toBe(true);
    }
  });

  it("un ejercicio o entrenamiento mal escrito, también", () => {
    expect(wrongExportFilter({ ejercicio: "abc" })).toBe(true);
    expect(wrongExportFilter({ sesion: "abc" })).toBe(true);
  });

  it("vacíos, fechas válidas e invertidas siguen funcionando", () => {
    expect(wrongExportFilter({})).toBe(false);
    expect(wrongExportFilter({ desde: "", hasta: "", ejercicio: "", sesion: "" })).toBe(false);
    expect(wrongExportFilter({ desde: "2026-05-01", hasta: "2026-05-10" })).toBe(false);
    const reversed = { desde: "2026-05-10", hasta: "2026-05-01" };
    expect(wrongExportFilter(reversed)).toBe(false);
    expect(parseFilters(reversed)).toMatchObject({ from: "2026-05-01", to: "2026-05-10" });
  });
});

describe("escala del gráfico", () => {
  it("usa saltos redondos que abarcan los datos", () => {
    expect(ticks(60, 70, false)).toEqual([60, 65, 70]);
    expect(ticks(61, 69, false)).toEqual([60, 65, 70]);
  });

  it("con un solo valor deja margen y nunca baja de cero", () => {
    expect(ticks(8, 8, true)).toEqual([7, 8, 9]);
    expect(ticks(0, 0, true)).toEqual([0, 1]);
  });

  it("las repeticiones van en enteros", () => {
    expect(ticks(1, 4, true).every(Number.isInteger)).toBe(true);
  });
});

describe("comparación con la marca anterior", () => {
  it("dice qué había antes según el tipo de récord y de carga", () => {
    expect(previousText({ kind: "weight", loadType: "external", previous: 60 })).toBe("antes 60 kg");
    expect(previousText({ kind: "reps", loadType: "external", previous: 8 })).toBe("antes 8 reps");
    expect(previousText({ kind: "weight", loadType: "assisted", previous: 30 })).toBe(
      "antes 30 kg de ayuda",
    );
    expect(previousText({ kind: "weight", loadType: "bodyweight", previous: 0 })).toBe(
      "antes sin lastre",
    );
    expect(previousText({ kind: "reps", loadType: "external", previous: null })).toBe("");
  });
});
