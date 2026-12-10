// Importación de rutinas en la base de datos: todo o nada, sin duplicados y privada.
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
let pulls: string;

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
const total = async (table: string) =>
  Number((await rows<{ n: number }>(`select count(*)::int as n from ${table}`))[0].n);
const snapshot = async () => ({
  routines: await total("routines"),
  days: await total("routine_days"),
  items: await total("routine_exercises"),
  custom: await total("custom_exercises"),
  sessions: await total("workout_sessions"),
  sets: await total("workout_sets"),
});

const item = (exercise_id: string, extra: Record<string, unknown> = {}) => ({
  exercise_id,
  custom: false,
  target_sets: 4,
  target_reps_min: 6,
  target_reps_max: 10,
  target_weight_kg: 62.5,
  rest_seconds: 120,
  target_rir: 2,
  target_rpe: null,
  notes: "Pausa abajo",
  ...extra,
});
const payload = (extra: Record<string, unknown> = {}) => ({
  routine_id: randomUUID(),
  name: "Importada",
  notes: "De una IA",
  new_exercises: [] as Record<string, unknown>[],
  days: [
    { name: "Torso", exercises: [item(press), item(pulls, { target_weight_kg: null })] },
    { name: "Pierna", exercises: [item(press)] },
  ],
  ...extra,
});
const importAs = async (user: string, routine: object) =>
  as(user, async () => {
    const [row] = await rows<{ created: boolean }>("select import_routine($1::jsonb) as created", [
      JSON.stringify(routine),
    ]);
    return row.created;
  });
const landmine = (id: string) => ({
  id,
  name: "Press en landmine",
  primary_muscle: "shoulders",
  equipment: "barbell",
  load_type: "external",
});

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
  [{ id: press }] = await rows<{ id: string }>(
    "select id from exercises where slug = 'press-banca-barra'",
  );
  [{ id: pulls }] = await rows<{ id: string }>("select id from exercises where slug = 'dominadas'");
});

afterAll(async () => {
  await db.close();
});

describe("importar una rutina", () => {
  it("guarda rutina, días, ejercicios, objetivos y orden para quien la importa", async () => {
    const routine = payload();
    expect(await importAs(A, routine)).toBe(true);
    const saved = await rows(
      `select r.user_id, r.name, r.notes, d.name as day, d.position as day_position,
              e.position, e.exercise_id, e.target_sets, e.target_reps_min, e.target_reps_max,
              e.target_weight_kg::float as weight, e.target_rir::float as rir, e.target_rpe,
              e.rest_seconds, e.notes as item_notes
       from routines r
       join routine_days d on d.routine_id = r.id
       join routine_exercises e on e.routine_day_id = d.id
       where r.id = $1 order by d.position, e.position`,
      [routine.routine_id],
    );
    expect(saved.map((row) => [row.day, row.day_position, row.position, row.exercise_id])).toEqual([
      ["Torso", 0, 0, press],
      ["Torso", 0, 1, pulls],
      ["Pierna", 1, 0, press],
    ]);
    expect(saved[0]).toMatchObject({
      user_id: A,
      name: "Importada",
      notes: "De una IA",
      target_sets: 4,
      target_reps_min: 6,
      target_reps_max: 10,
      weight: 62.5,
      rir: 2,
      target_rpe: null,
      rest_seconds: 120,
      item_notes: "Pausa abajo",
    });
    expect(saved[1].weight).toBeNull();
  });

  it("repetir la misma petición no crea nada más", async () => {
    const routine = payload({ new_exercises: [landmine(randomUUID())] });
    routine.days[1].exercises = [item(routine.new_exercises[0].id as string, { custom: true })];
    expect(await importAs(A, routine)).toBe(true);
    const before = await snapshot();
    expect(await importAs(A, routine)).toBe(false);
    expect(await snapshot()).toEqual(before);
  });

  it("con otro identificador crea otra rutina, aunque el nombre se repita", async () => {
    const before = await total("routines");
    expect(await importAs(A, payload())).toBe(true);
    expect(await total("routines")).toBe(before + 1);
  });

  it.each([
    ["un valor fuera de rango", () => ({ bad: item(press, { target_sets: 50 }) })],
    ["un ejercicio que no existe", () => ({ bad: item(randomUUID()) })],
    ["unas repeticiones al revés", () => ({ bad: item(press, { target_reps_max: 2 }) })],
    ["repeticiones sin indicar", () => ({ bad: item(press, { target_reps_min: null }) })],
  ])("si falla algo (%s) no queda nada a medias", async (_, make) => {
    const before = await snapshot();
    const routine = payload({ new_exercises: [{ ...landmine(randomUUID()), name: "Otro nuevo" }] });
    routine.days[1].exercises.push(make().bad);
    await expect(importAs(A, routine)).rejects.toThrow();
    expect(await snapshot()).toEqual(before);
  });

  it("pone límites de días y de ejercicios", async () => {
    const day = { name: "D", exercises: [item(press)] };
    await expect(importAs(A, payload({ days: [] }))).rejects.toThrow(/invalid_import/);
    await expect(importAs(A, payload({ days: Array(15).fill(day) }))).rejects.toThrow(
      /invalid_import/,
    );
    await expect(
      importAs(A, payload({ days: [{ name: "D", exercises: Array(41).fill(item(press)) }] })),
    ).rejects.toThrow(/invalid_import/);
  });

  it("crea el ejercicio propio una sola vez y lo reutiliza en la siguiente importación", async () => {
    const mine = () =>
      rows<{ id: string; is_archived: boolean }>(
        "select id, is_archived from custom_exercises where user_id = $1 and lower(name) = 'press en landmine'",
        [A],
      );
    const [existing] = await mine();
    await db.query("update custom_exercises set is_archived = true where id = $1", [existing.id]);

    const fresh = randomUUID();
    const routine = payload({ new_exercises: [{ ...landmine(fresh), name: "PRESS EN LANDMINE " }] });
    routine.days = [{ name: "D", exercises: [item(fresh, { custom: true })] }];
    await importAs(A, routine);

    expect(await mine()).toEqual([{ id: existing.id, is_archived: false }]);
    expect(
      await rows(
        `select e.custom_exercise_id from routine_exercises e
         join routine_days d on d.id = e.routine_day_id where d.routine_id = $1`,
        [routine.routine_id],
      ),
    ).toEqual([{ custom_exercise_id: existing.id }]);
  });

  it("no permite usar el ejercicio propio de otra persona ni ver lo importado", async () => {
    const [{ id: others }] = await rows<{ id: string }>(
      "select id from custom_exercises where user_id = $1 limit 1",
      [A],
    );
    const before = await snapshot();
    const stolen = payload({ days: [{ name: "D", exercises: [item(others, { custom: true })] }] });
    await expect(importAs(B, stolen)).rejects.toThrow();
    expect(await snapshot()).toEqual(before);
    await as(B, async () => {
      expect(await rows("select 1 from routines")).toHaveLength(0);
      expect(await rows("select 1 from routine_exercises")).toHaveLength(0);
      expect(await rows("select 1 from custom_exercises")).toHaveLength(0);
    });
  });

  it("el propietario sale de la sesión, aunque el contenido diga otra cosa", async () => {
    const routine = { ...payload(), user_id: A, owner: A };
    await importAs(B, routine);
    expect(await rows("select user_id from routines where id = $1", [routine.routine_id])).toEqual([
      { user_id: B },
    ]);
  });

  it("no puede pisar la rutina de otra persona usando su identificador", async () => {
    const [{ id }] = await rows<{ id: string }>("select id from routines where user_id = $1 limit 1", [
      A,
    ]);
    const before = await snapshot();
    await expect(importAs(B, payload({ routine_id: id }))).rejects.toThrow();
    expect(await snapshot()).toEqual(before);
  });

  it("sin sesión no se puede importar", async () => {
    await expect(
      as("", () => db.query("select import_routine('{}'::jsonb)"), "anon"),
    ).rejects.toThrow(/permission denied/);
    await expect(as("", () => db.query("select import_routine('{}'::jsonb)"))).rejects.toThrow(
      /not_authenticated/,
    );
  });

  it("conserva el historial y enseña las marcas anteriores al entrenar lo importado", async () => {
    const session = randomUUID();
    const exercise = randomUUID();
    const change = (data: object, kind: string, id: string) =>
      db.query("select apply_workout_change($1, $2::jsonb)", [
        session,
        JSON.stringify({ op: randomUUID(), kind, id, data }),
      ]);
    await as(B, async () => {
      await db.query("select start_workout($1, null)", [session]);
      await change({ exercise_id: press }, "exercise", exercise);
      await change(
        {
          session_exercise_id: exercise,
          weight_kg: 85,
          reps: 3,
          is_completed: true,
          completed_at: new Date().toISOString(),
        },
        "set",
        randomUUID(),
      );
      await db.query("select set_workout_status($1, 'completed')", [session]);
    });
    const past = () =>
      rows(
        `select s.* from workout_sets s join session_exercises e on e.id = s.session_exercise_id
         where e.session_id = $1`,
        [session],
      );
    const before = await past();
    const sets = await total("workout_sets");
    const sessions = await total("workout_sessions");

    const routine = payload({ days: [{ name: "D", exercises: [item(press)] }] });
    await importAs(B, routine);
    // Importar no crea entrenamientos ni marca series.
    expect(await total("workout_sets")).toBe(sets);
    expect(await total("workout_sessions")).toBe(sessions);
    expect(await past()).toEqual(before);

    await as(B, async () => {
      const [{ id: day }] = await rows<{ id: string }>(
        "select id from routine_days where routine_id = $1",
        [routine.routine_id],
      );
      await db.query("select start_workout($1, $2)", [randomUUID(), day]);
      const [{ h }] = await rows<{
        h: { bests: { weight: number }[]; sessions: { session_id: string }[] };
      }>("select exercise_history($1::uuid[]) as h", [[press]]);
      expect(h.bests.map((best) => Number(best.weight))).toContain(85);
      expect(h.sessions.map((past) => past.session_id)).toContain(session);
    });
  });
});
