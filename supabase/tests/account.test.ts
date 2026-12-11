// Fase 6.4: eliminar la propia cuenta y todos sus datos.
import { randomUUID } from "node:crypto";
import type { PGlite } from "@electric-sql/pglite";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createLocalDatabase, TABLES } from "../../scripts/backup/lib";

const A = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const B = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const PRIVATE = TABLES.filter((t) => t !== "exercises");

let db: PGlite;

/** Una cuenta con datos en todas las tablas, incluidas las referencias que no son en cascada. */
async function seed(user: string, name: string) {
  const [routine, day, custom, session, item] = Array.from({ length: 5 }, () => randomUUID());
  const run = (sql: string, params: unknown[]) => db.query(sql, params);
  const press = (
    await db.query<{ id: string }>("select id from public.exercises where slug = 'press-banca-barra'")
  ).rows[0].id;

  await run("insert into auth.users (id, email) values ($1, $2)", [user, `${name}@example.test`]);
  await run(
    `insert into public.custom_exercises (id, user_id, name, primary_muscle, equipment)
     values ($1, $2, 'Propio', 'back', 'cable')`,
    [custom, user],
  );
  await run("insert into public.exercise_favorites (user_id, exercise_id) values ($1, $2)", [user, press]);
  await run(
    "insert into public.exercise_setups (user_id, custom_exercise_id, setup) values ($1, $2, 'Polea 8')",
    [user, custom],
  );
  await run("insert into public.routines (id, user_id, name) values ($1, $2, 'Rutina')", [routine, user]);
  await run(
    "insert into public.routine_days (id, user_id, routine_id, name, position) values ($1, $2, $3, 'Día', 0)",
    [day, user, routine],
  );
  await run(
    `insert into public.routine_exercises (user_id, routine_day_id, custom_exercise_id, position, target_sets, target_reps_min, target_reps_max)
     values ($1, $2, $3, 0, 3, 8, 12)`,
    [user, day, custom],
  );
  await run(
    `insert into public.workout_sessions (id, user_id, routine_id, name, status, started_at, ended_at)
     values ($1, $2, $3, 'Entreno', 'completed', now(), now())`,
    [session, user, routine],
  );
  await run(
    `insert into public.session_exercises (id, user_id, session_id, custom_exercise_id, position, exercise_name, primary_muscle, equipment, load_type)
     values ($1, $2, $3, $4, 0, 'Propio', 'back', 'cable', 'external')`,
    [item, user, session, custom],
  );
  await run(
    `insert into public.workout_sets (user_id, session_exercise_id, position, weight_kg, reps, is_completed, completed_at)
     values ($1, $2, 0, 40, 10, true, now())`,
    [user, item],
  );
}

type Login = { method: string; secondsAgo: number };

/** Llama a la función como lo haría la API, con la sesión que se describa. */
async function remove(user: string, { method, secondsAgo }: Login, role = "authenticated") {
  const claims = {
    sub: user,
    amr: [{ method, timestamp: Math.floor(Date.now() / 1000) - secondsAgo }],
  };
  await db.query("select set_config('request.jwt.claim.sub', $1, false)", [user]);
  await db.query("select set_config('request.jwt.claims', $1, false)", [JSON.stringify(claims)]);
  await db.exec(`set role ${role}`);
  try {
    await db.query("select public.delete_my_account()");
  } finally {
    await db.exec("reset role");
    await db.query("select set_config('request.jwt.claim.sub', '', false)");
    await db.query("select set_config('request.jwt.claims', '', false)");
  }
}

const rowsOf = async (user: string) => {
  const counts: Record<string, number> = {};
  for (const table of ["auth.users", ...PRIVATE.map((t) => `public.${t}`)]) {
    const column = table === "auth.users" || table === "public.profiles" ? "id" : "user_id";
    const { rows } = await db.query<{ n: number }>(
      `select count(*)::int as n from ${table} where ${column} = $1`,
      [user],
    );
    counts[table] = rows[0].n;
  }
  return counts;
};
const NOW: Login = { method: "password", secondsAgo: 10 };

beforeEach(async () => {
  db = await createLocalDatabase();
  await seed(A, "ana");
  await seed(B, "berto");
});
afterEach(() => db.close());

describe("eliminar la propia cuenta", () => {
  it("borra la cuenta y todos sus datos, y nada de la otra", async () => {
    const before = await rowsOf(B);
    expect(Object.values(await rowsOf(A)).every((n) => n > 0)).toBe(true);

    await remove(A, NOW);

    expect(Object.values(await rowsOf(A)).every((n) => n === 0)).toBe(true);
    expect(await rowsOf(B)).toEqual(before);
    const { rows } = await db.query<{ n: number }>("select count(*)::int as n from public.exercises");
    expect(rows[0].n).toBeGreaterThan(80);
  });

  it.each([
    ["la contraseña se escribió hace más de 5 minutos", { method: "password", secondsAgo: 301 }],
    ["la sesión viene de un enlace de correo", { method: "recovery", secondsAgo: 10 }],
  ])("se niega si %s", async (_case, login) => {
    await expect(remove(A, login)).rejects.toThrow("reauthentication_required");
    expect((await rowsOf(A))["auth.users"]).toBe(1);
  });

  it("nadie sin sesión puede usarla", async () => {
    await expect(remove(A, NOW, "anon")).rejects.toThrow("permission denied");
    expect((await rowsOf(A))["auth.users"]).toBe(1);
  });

  it("otro dispositivo que aún tenga su sesión ya no puede escribir nada", async () => {
    await remove(A, NOW);
    await db.query("select set_config('request.jwt.claim.sub', $1, false)", [A]);
    await db.exec("set role authenticated");
    const routine = JSON.stringify({
      routine_id: randomUUID(),
      name: "Tarde",
      days: [{ name: "D", exercises: [] }],
    });
    const change = JSON.stringify({ op: randomUUID(), kind: "notes", id: randomUUID(), data: { notes: "x" } });
    try {
      await expect(db.query("select start_workout($1, null)", [randomUUID()])).rejects.toThrow();
      await expect(db.query("select import_routine($1::jsonb)", [routine])).rejects.toThrow();
      const { rows } = await db.query<{ r: { result: string } }>(
        "select apply_workout_change($1, $2::jsonb) as r",
        [randomUUID(), change],
      ).catch(() => ({ rows: [{ r: { result: "rechazado" } }] }));
      expect(rows[0].r.result).not.toBe("ok");
    } finally {
      await db.exec("reset role");
      await db.query("select set_config('request.jwt.claim.sub', '', false)");
    }
    expect(Object.values(await rowsOf(A)).every((n) => n === 0)).toBe(true);
  });

  it("no deja ninguna función con privilegios en la parte expuesta", async () => {
    const { rows } = await db.query(
      `select proname from pg_proc
       where pronamespace = 'public'::regnamespace and prosecdef`,
    );
    expect(rows).toEqual([]);
  });
});
