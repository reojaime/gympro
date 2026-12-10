// Fase 5: récords, marcas por ejercicio y búsqueda en el historial.
import { randomUUID } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const here = (path: string) => fileURLToPath(new URL(path, import.meta.url));
const readSql = (path: string) => readFileSync(here(path), "utf8");

const A = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const B = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";

let db: PGlite;
let press: string;
let assisted: string;
let pullup: string;

async function as<T>(userId: string, run: () => Promise<T>, role = "authenticated") {
  await db.query("select set_config('request.jwt.claim.sub', $1, false)", [userId]);
  await db.exec(`set role ${role}`);
  try {
    return await run();
  } finally {
    await db.exec("reset role");
    await db.query("select set_config('request.jwt.claim.sub', '', false)");
  }
}
const rows = async <T = Record<string, unknown>>(sql: string, params: unknown[] = []) =>
  (await db.query<T>(sql, params)).rows;

type SetData = [weight: number | null, reps: number, extra?: { warmup?: boolean; done?: boolean }];

/** Crea un entrenamiento con fecha fija a través de las mismas funciones que usa la app. */
async function workout(
  day: string,
  exercise: string,
  sets: SetData[],
  { user = B, end = "completed", notes = "" } = {},
) {
  const session = randomUUID();
  const item = randomUUID();
  const apply = (change: Record<string, unknown>) =>
    as(user, () =>
      db.query("select apply_workout_change($1, $2::jsonb)", [
        session,
        JSON.stringify({ op: randomUUID(), ...change }),
      ]),
    );
  await as(user, () => db.query("select start_workout($1, null)", [session]));
  await apply({ kind: "exercise", id: item, data: { exercise_id: exercise, notes } });
  for (const [index, [weight, reps, extra = {}]] of sets.entries()) {
    const done = extra.done ?? true;
    await apply({
      kind: "set",
      id: randomUUID(),
      data: {
        session_exercise_id: item,
        weight_kg: weight,
        reps,
        is_warmup: extra.warmup ?? false,
        is_completed: done,
        completed_at: done ? `${day}T10:0${index}:00Z` : null,
      },
    });
  }
  if (end !== "open") {
    await as(user, () => db.query("select set_workout_status($1, $2)", [session, end]));
  }
  await db.query(
    `update workout_sessions set started_at = $2::timestamptz,
       ended_at = case when ended_at is null then null else $2::timestamptz + interval '1 hour' end
     where id = $1`,
    [session, `${day}T10:00:00Z`],
  );
  return session;
}

type RecordRow = {
  session_id: string;
  exercise: string;
  exercise_name: string;
  load_type: string;
  kind: string;
  weight: string;
  reps: number;
  previous: string | null;
};
const records = (exercise: string | null, user = B) =>
  as(user, () =>
    rows<RecordRow>("select * from workout_records($1) order by started_at, weight", [exercise]),
  );
const brief = (list: RecordRow[]) =>
  list.map((r) => [
    r.session_id,
    r.kind,
    Number(r.weight),
    r.reps,
    r.previous === null ? null : Number(r.previous),
  ]);

type MarkRow = {
  exercise: string;
  exercise_name: string;
  load_type: string;
  sessions: number;
  first_at: Date;
  last_at: Date;
  weight: string;
  reps: number;
  achieved_at: Date;
  session_id: string;
};
const marks = (exercise: string | null, user = B) =>
  as(user, () => rows<MarkRow>("select * from exercise_marks($1) order by weight", [exercise]));

const found = async (search: string | null, exercise: string | null = null, user = B) =>
  (
    await as(user, () =>
      rows<{ id: string }>("select id from history_sessions($1, $2) order by started_at", [
        search,
        exercise,
      ]),
    )
  ).map((row) => row.id);

beforeAll(async () => {
  db = new PGlite();
  await db.exec(readSql("./supabase-stub.sql"));
  for (const file of readdirSync(here("../migrations")).sort()) {
    await db.exec(readSql(`../migrations/${file}`));
  }
  for (const [id, email] of [
    [A, "a@example.test"],
    [B, "b@example.test"],
  ]) {
    await db.query("insert into auth.users (id, email) values ($1, $2)", [id, email]);
  }
  const first = async (where: string) =>
    (await rows<{ id: string }>(`select id from exercises where ${where} limit 1`))[0].id;
  press = await first("slug = 'press-banca-barra'");
  assisted = await first("load_type = 'assisted'");
  pullup = await first("load_type = 'bodyweight'");
});

afterAll(async () => {
  await db.close();
});

describe("récords por entrenamiento", () => {
  let base: string, heavier: string, moreReps: string, nothing: string;

  beforeAll(async () => {
    base = await workout("2026-01-05", press, [[60, 8], [100, 1, { warmup: true }]]);
    heavier = await workout("2026-01-12", press, [[62.5, 5], [65, 4], [90, 3, { done: false }]]);
    moreReps = await workout("2026-01-19", press, [[60, 10], [60, 9]]);
    nothing = await workout("2026-01-26", press, [[60, 8]]);
    await workout("2026-02-02", press, [[200, 1]], { end: "cancelled" });
    await workout("2026-02-09", press, [[300, 1]], { user: A });
  });

  it("la primera vez solo fija la marca; después, más peso o más repeticiones", async () => {
    expect(brief(await records(press))).toEqual([
      [heavier, "weight", 65, 4, 60],
      [moreReps, "reps", 60, 10, 8],
    ]);
  });

  it("no cuentan calentamientos, series sin hacer, canceladas ni abiertas", async () => {
    const open = await workout("2026-02-16", press, [[500, 1]], { end: "open" });
    const list = await records(press);
    expect(list.map((r) => Number(r.weight))).toEqual([65, 60]);
    expect(list.map((r) => r.session_id)).not.toContain(open);
    await as(B, () => db.query("delete from workout_sessions where id = $1", [open]));
  });

  it("se recalculan al corregir y al borrar un entrenamiento antiguo", async () => {
    await db.query(
      `update workout_sets set weight_kg = 70 where session_exercise_id in
         (select id from session_exercises where session_id = $1) and not is_warmup`,
      [base],
    );
    // Con 70 kg desde el primer día, ni 65 kg ni las repeticiones a 60 kg son récord.
    expect(await records(press)).toEqual([]);
    await as(B, () => db.query("delete from workout_sessions where id = $1", [base]));
    // Ahora la primera es la de 65 kg: pasa a ser la marca de partida.
    expect(brief(await records(press))).toEqual([]);
    expect((await marks(press)).map((m) => Number(m.weight))).toEqual([60, 62.5, 65]);
    expect(await found(null)).toEqual([heavier, moreReps, nothing]);
  });

  it("asistido: menos ayuda es récord, más ayuda no", async () => {
    await workout("2026-03-02", assisted, [[30, 8]]);
    await workout("2026-03-09", assisted, [[35, 12]]);
    const better = await workout("2026-03-16", assisted, [[25, 6]]);
    expect(brief(await records(assisted))).toEqual([[better, "weight", 25, 6, 30]]);
  });

  it("peso corporal: sin lastre cuentan las repeticiones; con lastre, el lastre", async () => {
    await workout("2026-04-06", pullup, [[null, 8]]);
    const reps = await workout("2026-04-13", pullup, [[null, 10]]);
    const ballast = await workout("2026-04-20", pullup, [[10, 4]]);
    expect(brief(await records(pullup))).toEqual([
      [reps, "reps", 0, 10, 8],
      [ballast, "weight", 10, 4, 0],
    ]);
  });

  it("cada cuenta ve solo sus récords", async () => {
    expect(await records(press, A)).toEqual([]);
    expect((await records(null)).every((r) => r.exercise !== undefined)).toBe(true);
    expect((await marks(press, A)).map((m) => Number(m.weight))).toEqual([300]);
  });
});

// Regresión: con un mismo peso, el récord de repeticiones tapaba al de peso.
describe("récord de peso y de repeticiones en el mismo entrenamiento", () => {
  let squat: string, base: string, both: string;
  const kinds = async (user = B) => brief(await records(squat, user)).sort();

  beforeAll(async () => {
    squat = (await rows<{ id: string }>("select id from exercises where slug = 'sentadilla-barra'"))[0]
      .id;
    base = await workout("2025-01-06", squat, [[70, 8]]);
    both = await workout("2025-01-13", squat, [[75, 8], [75, 10], [75, 9], [75, 12]]);
  });

  afterAll(async () => {
    await db.query(
      "delete from workout_sessions where id in (select session_id from session_exercises where exercise_id = $1)",
      [squat],
    );
  });

  it("conserva los dos, uno de cada tipo, sin inventar una marca anterior", async () => {
    expect(await kinds()).toEqual(
      [
        [both, "weight", 75, 8, 70],
        // Nunca había usado 75 kg: no hay repeticiones anteriores con las que comparar.
        [both, "reps", 75, 12, null],
      ].sort(),
    );
  });

  it("con referencia anterior, cada récord dice cuál era", async () => {
    const next = await workout("2025-01-20", squat, [[80, 5], [75, 13]]);
    expect(brief(await records(squat)).filter(([id]) => id === next).sort()).toEqual(
      [
        [next, "weight", 80, 5, 75],
        [next, "reps", 75, 13, 12],
      ].sort(),
    );
    await as(B, () => db.query("delete from workout_sessions where id = $1", [next]));
  });

  it("la otra cuenta no ve ninguno ni los altera con los suyos", async () => {
    expect(await records(squat, A)).toEqual([]);
    const mine = await kinds();
    await workout("2025-01-01", squat, [[200, 20]], { user: A });
    expect(await kinds()).toEqual(mine);
    expect(await records(squat, A)).toEqual([]);
  });

  it("se recalculan al corregir y al borrar", async () => {
    // Con 75 kg ya en el primer día, deja de haber récord de peso: solo repeticiones.
    await db.query(
      `update workout_sets set weight_kg = 75 where session_exercise_id in
         (select id from session_exercises where session_id = $1)`,
      [base],
    );
    expect(await kinds()).toEqual([[both, "reps", 75, 12, 8]]);
    await as(B, () => db.query("delete from workout_sessions where id = $1", [base]));
    expect(await kinds()).toEqual([]);
  });
});

describe("marcas por ejercicio", () => {
  it("cuenta entrenamientos y fechas y guarda dónde se logró cada marca", async () => {
    const list = await marks(pullup);
    expect(list.map((m) => [Number(m.weight), m.reps, m.sessions])).toEqual([
      [0, 10, 3],
      [10, 4, 3],
    ]);
    expect(list[0].first_at.toISOString().slice(0, 10)).toBe("2026-04-06");
    expect(list[0].last_at.toISOString().slice(0, 10)).toBe("2026-04-20");
    expect(list[0].achieved_at.toISOString().slice(0, 10)).toBe("2026-04-13");
  });

  it("sin ejercicio, devuelve solo los pesos extremos de cada uno", async () => {
    const all = await marks(null);
    const pressMarks = all.filter((m) => m.exercise === press).map((m) => Number(m.weight));
    expect(pressMarks).toEqual([60, 65]);
    expect(new Set(all.map((m) => m.exercise))).toEqual(new Set([press, assisted, pullup]));
  });

  it("un ejercicio propio renombrado y archivado conserva su historial", async () => {
    const custom = randomUUID();
    await as(B, () =>
      db.query(
        `insert into custom_exercises (id, user_id, name, primary_muscle, equipment)
         values ($1, $2, 'Remo raro', 'back', 'machine')`,
        [custom, B],
      ),
    );
    const session = await workout("2026-05-04", custom, [[40, 10]]);
    await as(B, () =>
      db.query("update custom_exercises set name = 'Remo nuevo', is_archived = true where id = $1", [
        custom,
      ]),
    );
    expect((await marks(custom)).map((m) => [m.exercise_name, Number(m.weight)])).toEqual([
      ["Remo nuevo", 40],
    ]);
    expect(await found(null, custom)).toEqual([session]);
    expect(await marks(custom, A)).toEqual([]);
  });
});

describe("búsqueda en el historial", () => {
  it("busca sin tildes en nombre, notas y ejercicios, solo en lo propio y completado", async () => {
    const session = await workout("2026-06-01", press, [[50, 5]], { notes: "Molestia en el HOMBRO" });
    expect(await found("hombro")).toEqual([session]);
    expect(await found("molestía")).toEqual([session]);
    expect(await found("hombro", null, A)).toEqual([]);
    expect(await found("100%_")).toEqual([]);
    expect((await found("libre")).length).toBeGreaterThan(5);
  });

  it("filtra por ejercicio", async () => {
    expect((await found(null, pullup)).length).toBe(3);
    expect(await found(null, pullup, A)).toEqual([]);
  });

  it("sin sesión iniciada no se puede llamar", async () => {
    for (const sql of [
      "select * from workout_records()",
      "select * from exercise_marks()",
      "select * from history_sessions()",
    ]) {
      await expect(as("", () => db.query(sql), "anon")).rejects.toThrow(/permission denied/);
    }
  });
});
