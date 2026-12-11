// Fase 6.2: copia de seguridad cifrada y restauración, sobre un PostgreSQL local.
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  checkRestore,
  collect,
  createLocalDatabase,
  fingerprints,
  newProjectSql,
  open,
  restoreIntoLocal,
  restoreSql,
  seal,
  TABLES,
  type Backup,
  type Source,
} from "../scripts/backup/lib";

const A = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const B = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const PASSPHRASE = "una frase larga de prueba";

let original: PGlite;
let backup: Backup;
const ids = { routine: randomUUID(), otherRoutine: randomUUID(), session: randomUUID() };

/** Lee un PostgreSQL local como el script lee Supabase: por páginas. */
const sourceFrom = (db: PGlite): Source => ({
  accounts: async () =>
    (await db.query<{ id: string; email: string }>("select id, email from auth.users order by id"))
      .rows,
  page: async (table, from, to) =>
    (
      await db.query<{ row: Record<string, unknown> }>(
        `select to_jsonb(t) as row from public.${table} t order by id offset $1 limit $2`,
        [from, to - from + 1],
      )
    ).rows.map((r) => r.row),
});

async function seed(db: PGlite, user: string, name: string, routine: string, session: string) {
  const [day, custom, item] = [randomUUID(), randomUUID(), randomUUID()];
  const press = (await db.query<{ id: string }>(
    "select id from public.exercises where slug = 'press-banca-barra'",
  )).rows[0].id;
  const run = (sql: string, params: unknown[]) => db.query(sql, params);

  await run("insert into auth.users (id, email) values ($1, $2)", [user, `${name}@example.test`]);
  await run("update public.profiles set display_name = $2 where id = $1", [user, name]);
  await run(
    `insert into public.custom_exercises (id, user_id, name, primary_muscle, equipment, secondary_muscles)
     values ($1, $2, 'Remo raro con $comillas'' y "dobles"', 'back', 'cable', '{biceps}')`,
    [custom, user],
  );
  await run("insert into public.exercise_favorites (user_id, exercise_id) values ($1, $2)", [user, press]);
  await run("insert into public.exercise_setups (user_id, exercise_id, setup) values ($1, $2, 'Asiento 4')", [user, press]);
  await run("insert into public.routines (id, user_id, name) values ($1, $2, $3)", [routine, user, `Rutina ${name}`]);
  await run(
    "insert into public.routine_days (id, user_id, routine_id, name, position) values ($1, $2, $3, 'Día 1', 0)",
    [day, user, routine],
  );
  await run(
    `insert into public.routine_exercises (user_id, routine_day_id, exercise_id, position, target_sets, target_reps_min, target_reps_max, target_weight_kg)
     values ($1, $2, $3, 0, 3, 8, 12, 72.5)`,
    [user, day, press],
  );
  await run(
    `insert into public.workout_sessions (id, user_id, routine_id, name, status, started_at, ended_at, notes)
     values ($1, $2, $3, 'Entreno', 'completed', '2026-12-01T17:00:00.123456Z', '2026-12-01T18:00:00Z', E'línea 1\\nlínea 2 · ñ')`,
    [session, user, routine],
  );
  await run(
    `insert into public.session_exercises (id, user_id, session_id, exercise_id, position, exercise_name, primary_muscle, equipment, load_type)
     values ($1, $2, $3, $4, 0, 'Press de banca con barra', 'chest', 'barbell', 'external')`,
    [item, user, session, press],
  );
  await run(
    `insert into public.workout_sets (user_id, session_exercise_id, position, weight_kg, reps, rir, is_completed, completed_at)
     values ($1, $2, 0, 72.5, 8, 1.5, true, '2026-12-01T17:10:00Z'), ($1, $2, 1, null, null, null, false, null)`,
    [user, item],
  );
}

beforeAll(async () => {
  original = await createLocalDatabase();
  await seed(original, A, "ana", ids.routine, ids.session);
  await seed(original, B, "berto", ids.otherRoutine, randomUUID());
  backup = await collect(sourceFrom(original));
});
afterAll(() => original.close());

describe("recoger los datos", () => {
  it("incluye las dos cuentas y todas las tablas", () => {
    expect(backup.accounts.map((a) => a.id)).toEqual([A, B]);
    expect(Object.keys(backup.tables)).toEqual([...TABLES]);
    expect(backup.tables.workout_sets).toHaveLength(4);
    expect(backup.tables.exercises.length).toBeGreaterThan(80);
  });

  it("lee todas las páginas, sin cortar en el límite del servidor", async () => {
    const many = Array.from({ length: 1201 }, (_, n) => ({ id: String(n) }));
    const source: Source = {
      accounts: async () => [{ id: A, email: "ana@example.test" }],
      page: async (table, from, to) =>
        table === "workout_sets" ? many.slice(from, to + 1) : [{ id: "x" }],
    };
    expect((await collect(source)).tables.workout_sets).toHaveLength(1201);
  });

  /** Un servidor al que le falla una tabla con un código concreto. */
  const failing = (broken: string, code: string): Source => ({
    accounts: async () => [{ id: A, email: "ana@example.test" }],
    page: async (table) => {
      if (table === broken) throw Object.assign(new Error(`No se pudo leer ${table}`), { code });
      return [{ id: "x" }];
    },
  });

  it("antes de aplicar la migración de los ajustes, copia todo lo demás y lo dice", async () => {
    const missing: string[] = [];
    const result = await collect(failing("exercise_setups", "PGRST205"), (t) => missing.push(t));
    expect(result.tables.exercise_setups).toEqual([]);
    expect(result.tables.workout_sets).toHaveLength(1);
    expect(missing).toEqual(["exercise_setups"]);
  });

  it("si falta otra tabla, o el fallo es otro, no hay copia", async () => {
    await expect(collect(failing("workout_sets", "PGRST205"))).rejects.toThrow("workout_sets");
    await expect(collect(failing("exercise_setups", "57014"))).rejects.toThrow("exercise_setups");
  });

  it("no da por buena una copia sin cuentas o sin biblioteca", async () => {
    const empty: Source = { accounts: async () => [], page: async () => [] };
    await expect(collect(empty)).rejects.toThrow("vacía");
  });
});

describe("archivo cifrado", () => {
  it("se abre con la misma contraseña y no deja nada legible", () => {
    const file = seal(backup, PASSPHRASE);
    expect(file.toString("latin1")).not.toContain("example.test");
    expect(open(file, PASSPHRASE)).toEqual(backup);
  });

  it("rechaza otra contraseña y un archivo alterado", () => {
    const file = seal(backup, PASSPHRASE);
    expect(() => open(file, "otra contraseña distinta")).toThrow("No se puede abrir");
    file[file.length - 1] ^= 1;
    expect(() => open(file, PASSPHRASE)).toThrow("No se puede abrir");
  });
});

describe("restaurar", () => {
  it("en una base de datos nueva deja exactamente lo mismo", async () => {
    const restored = await restoreIntoLocal(backup);
    expect(await fingerprints(restored)).toEqual(await fingerprints(original));
    await restored.close();
  });

  it("la comprobación confirma cada tabla", async () => {
    const result = await checkRestore(backup);
    expect(result.map((r) => r.table)).toEqual([...TABLES]);
    expect(result.every((r) => r.ok)).toBe(true);
  });

  it("una copia hecha antes de existir los ajustes se abre y se restaura igual", async () => {
    const old = structuredClone(backup);
    delete (old.tables as Partial<Backup["tables"]>).exercise_setups;
    const opened = open(seal(old, PASSPHRASE), PASSPHRASE);
    expect(opened.tables.exercise_setups).toEqual([]);
    expect((await checkRestore(opened)).every((r) => r.ok)).toBe(true);
  });

  it("falla si a la copia le falta una pieza", async () => {
    const broken = structuredClone(backup);
    broken.tables.session_exercises = [];
    await expect(checkRestore(broken)).rejects.toThrow();
  });

  it("recupera lo borrado sin pisar lo que se cambió después", async () => {
    const db = await restoreIntoLocal(backup);
    await db.query("delete from public.routines where id = $1", [ids.routine]);
    await db.query("delete from public.workout_sessions where id = $1", [ids.session]);
    await db.query("update public.routines set name = 'Nombre nuevo' where id = $1", [ids.otherRoutine]);

    await db.exec(restoreSql(backup));

    const names = (await db.query<{ name: string }>("select name from public.routines order by name")).rows;
    expect(names.map((r) => r.name)).toEqual(["Nombre nuevo", "Rutina ana"]);
    const count = async (table: string) =>
      (await db.query<{ n: number }>(`select count(*)::int as n from public.${table}`)).rows[0].n;
    expect(await count("workout_sessions")).toBe(2);
    expect(await count("workout_sets")).toBe(4);
    expect(await count("routine_exercises")).toBe(2);
    await db.close();
  });
});

// Se ha perdido el proyecto entero: base de datos vacía y cuentas creadas de nuevo.
describe("reconstruir desde cero", () => {
  const NEW_A = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
  const NEW_B = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";

  async function emptyProject(accounts: [string, string][]) {
    const db = new PGlite();
    await db.exec(readFileSync(new URL("../supabase/tests/supabase-stub.sql", import.meta.url), "utf8"));
    await db.exec("set timezone = 'UTC'");
    for (const [id, email] of accounts) {
      await db.query("insert into auth.users (id, email) values ($1, $2)", [id, email]);
    }
    return db;
  }

  it("un solo archivo crea las tablas y devuelve cada dato a su dueño, aunque cambie su identificador", async () => {
    const db = await emptyProject([
      [NEW_A, "ana@example.test"],
      [NEW_B, "Berto@example.test"],
    ]);
    await db.exec(newProjectSql(backup));

    const rowsOf = async (source: PGlite, table: string, user: string) =>
      (
        await source.query<{ n: number }>(
          `select count(*)::int as n from public.${table} where ${table === "profiles" ? "id" : "user_id"} = $1`,
          [user],
        )
      ).rows[0].n;
    for (const table of TABLES.filter((t) => t !== "exercises")) {
      expect([table, await rowsOf(db, table, NEW_A)]).toEqual([table, await rowsOf(original, table, A)]);
      expect([table, await rowsOf(db, table, NEW_B)]).toEqual([table, await rowsOf(original, table, B)]);
      expect(await rowsOf(db, table, A)).toBe(0);
    }
    const { rows: names } = await db.query<{ display_name: string }>(
      "select display_name from public.profiles where id = $1",
      [NEW_A],
    );
    expect(names).toEqual([{ display_name: "ana" }]);

    // Los permisos vuelven con las tablas: cada cuenta solo ve lo suyo.
    await db.query("select set_config('request.jwt.claim.sub', $1, false)", [NEW_B]);
    await db.exec("set role authenticated");
    const { rows: seen } = await db.query<{ name: string }>("select name from public.routines");
    expect(seen).toEqual([{ name: "Rutina berto" }]);
    await db.exec("reset role");
    await db.close();
  });

  it("si falta crear una cuenta lo dice y no deja nada a medias", async () => {
    const db = await emptyProject([[NEW_A, "ana@example.test"]]);
    await expect(db.exec(newProjectSql(backup))).rejects.toThrow(/Falta la cuenta berto@example.test/);
    await db.exec("rollback");
    const { rows } = await db.query("select tablename from pg_tables where schemaname = 'public'");
    expect(rows).toEqual([]);
    await db.close();
  });
});
