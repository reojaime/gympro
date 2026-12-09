// Registro de entrenamientos: estados, guardado con versiones y memoria por ejercicio.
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
const routine = randomUUID();
const day = randomUUID();
const emptyDay = randomUUID();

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

type Result = { result: string; reason?: string; version?: number };
type Change = {
  kind: string;
  id: string;
  op?: string;
  base?: number;
  prior?: string[];
  force?: boolean;
  history?: boolean;
  data?: Record<string, unknown>;
};
const apply = async (session: string, change: Change, user = B) =>
  as(user, async () => {
    const [row] = await rows<{ r: Result }>("select apply_workout_change($1, $2::jsonb) as r", [
      session,
      JSON.stringify({ op: randomUUID(), ...change }),
    ]);
    return row.r;
  });
const status = (session: string, next: string, user = B) =>
  as(user, () => db.query("select set_workout_status($1, $2)", [session, next]));
const start = (session: string, routineDay: string | null, user = B) =>
  as(user, () => db.query("select start_workout($1, $2)", [session, routineDay]));

type Best = { exercise: string; load_type: string; weight: number; reps: number };
type Past = { session_id: string; sets: { weight: number; reps: number; warmup: boolean }[] };
const history = async (exercise: string, user = B) =>
  as(user, async () => {
    const [row] = await rows<{ h: { bests: Best[]; sessions: Past[] } }>(
      "select exercise_history($1::uuid[]) as h",
      [[exercise]],
    );
    return {
      sessions: row.h.sessions,
      bests: row.h.bests
        .map((best) => [Number(best.weight), best.reps])
        .sort((x, y) => x[0] - y[0]),
    };
  });

const done = (weight: number | null, reps: number, extra: Record<string, unknown> = {}) => ({
  weight_kg: weight,
  reps,
  is_completed: true,
  completed_at: new Date().toISOString(),
  ...extra,
});

const setsOf = (session: string) =>
  rows<{ id: string; version: number; exercise: string; session_exercise_id: string }>(
    `select s.id, s.version, s.session_exercise_id,
            coalesce(e.exercise_id, e.custom_exercise_id) as exercise
     from workout_sets s join session_exercises e on e.id = s.session_exercise_id
     where e.session_id = $1 order by e.position, s.position`,
    [session],
  );

/** Entrenamiento libre con un ejercicio y las series indicadas. */
async function workout(exercise: string, sets: Record<string, unknown>[], end = "completed") {
  const session = randomUUID();
  const item = randomUUID();
  await start(session, null);
  expect(
    (await apply(session, { kind: "exercise", id: item, data: { exercise_id: exercise } })).result,
  ).toBe("ok");
  const ids: string[] = [];
  for (const data of sets) {
    const id = randomUUID();
    ids.push(id);
    await apply(session, { kind: "set", id, data: { session_exercise_id: item, ...data } });
  }
  if (end !== "open") await status(session, end);
  return { session, item, ids };
}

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
  [{ id: assisted }] = await rows<{ id: string }>(
    "select id from exercises where load_type = 'assisted' limit 1",
  );
  await as(B, async () => {
    await db.query("select create_routine($1, 'Torso')", [routine]);
    await db.query("delete from routine_days where routine_id = $1", [routine]);
    await db.query("select add_routine_day($1, $2)", [routine, day]);
    await db.query("select add_routine_day($1, $2)", [routine, emptyDay]);
    await db.query("select add_routine_exercise($1, $2, $3, false)", [randomUUID(), day, press]);
  });
});

afterAll(async () => {
  await db.close();
});

describe("empezar y estados", () => {
  const session = randomUUID();

  it("no empieza un día sin ejercicios", async () => {
    await expect(start(randomUUID(), emptyDay)).rejects.toThrow(/routine_day_empty/);
  });

  it("empieza una vez aunque se repita la petición, sin nada marcado como hecho", async () => {
    await start(session, day);
    await start(session, day);
    expect(await rows("select 1 from workout_sessions where user_id = $1", [B])).toHaveLength(1);
    expect(await rows("select 1 from workout_sets where is_completed")).toHaveLength(0);
    expect(await setsOf(session)).toHaveLength(3);
  });

  it("no abre un segundo entrenamiento", async () => {
    await expect(start(randomUUID(), null)).rejects.toThrow(/workout_already_open/);
    await expect(start(randomUUID(), day)).rejects.toThrow(/workout_already_open/);
  });

  it("pausa, reanuda y acumula el tiempo en pausa", async () => {
    await status(session, "paused");
    await status(session, "paused");
    await db.query(
      `update workout_sessions set paused_at = now() - interval '90 seconds',
         started_at = now() - interval '1 hour' where id = $1`,
      [session],
    );
    await status(session, "active");
    const [row] = await rows<{ paused_seconds: number; status: string }>(
      "select paused_seconds, status from workout_sessions where id = $1",
      [session],
    );
    expect(row.status).toBe("active");
    expect(row.paused_seconds).toBeGreaterThanOrEqual(90);
    expect(row.paused_seconds).toBeLessThan(100);
  });

  it("finaliza una vez y ya no cambia de estado", async () => {
    await status(session, "completed");
    await status(session, "completed");
    for (const next of ["active", "paused", "cancelled"]) {
      await expect(status(session, next)).rejects.toThrow(/invalid_transition/);
    }
    await expect(
      as(B, () =>
        db.query(
          "update workout_sessions set status = 'active', ended_at = null where id = $1",
          [session],
        ),
      ),
    ).rejects.toThrow(/invalid_transition/);
  });

  it("A no puede tocar el entrenamiento de B, ni sin sesión", async () => {
    await expect(status(session, "cancelled", A)).rejects.toThrow(/session_not_found/);
    expect(await apply(session, { kind: "notes", id: session, data: { notes: "x" } }, A)).toEqual({
      result: "conflict",
      reason: "session_missing",
    });
    await expect(
      as("", () => db.query("select set_workout_status($1, 'active')", [session]), "anon"),
    ).rejects.toThrow(/permission denied/);
    await expect(
      as("", () => db.query("select exercise_history($1::uuid[])", [[press]]), "anon"),
    ).rejects.toThrow(/permission denied/);
    await expect(
      as("", () => db.query("select apply_workout_change($1, '{}')", [session]), "anon"),
    ).rejects.toThrow(/permission denied/);
  });
});

describe("guardado sin sobrescribir", () => {
  const session = randomUUID();
  let set: { id: string; version: number; session_exercise_id: string };

  beforeAll(async () => {
    await start(session, day);
    [set] = await setsOf(session);
  });

  const save = (change: Partial<Change>, weight: number) =>
    apply(session, { kind: "set", id: set.id, data: done(weight, 10), ...change });
  const weight = async () =>
    Number(
      (await rows<{ weight_kg: string }>("select weight_kg from workout_sets where id = $1", [
        set.id,
      ]))[0].weight_kg,
    );

  it("guarda un peso decimal y repetir la petición no cambia nada", async () => {
    const op = randomUUID();
    expect(await save({ op, base: set.version }, 62.5)).toEqual({
      result: "ok",
      version: set.version + 1,
    });
    expect(await save({ op, base: set.version }, 62.5)).toEqual({
      result: "ok",
      version: set.version + 1,
    });
    expect(await weight()).toBe(62.5);
  });

  it("un cambio basado en una versión vieja es un conflicto y no se aplica", async () => {
    expect(await save({ base: set.version }, 99)).toEqual({
      result: "conflict",
      reason: "changed",
    });
    expect(await weight()).toBe(62.5);
  });

  it("si se perdió la respuesta, el siguiente cambio propio sí se aplica", async () => {
    const lost = randomUUID();
    const base = set.version + 1;
    await save({ op: lost, base }, 65);
    expect((await save({ base, prior: [lost] }, 67.5)).result).toBe("ok");
    expect(await weight()).toBe(67.5);
  });

  it("si la persona elige su versión, se aplica", async () => {
    expect((await save({ base: 1, force: true }, 70)).result).toBe("ok");
    expect(await weight()).toBe(70);
  });

  it("añadir y borrar una serie dos veces no duplica ni falla", async () => {
    const id = randomUUID();
    const op = randomUUID();
    const add = {
      kind: "set",
      id,
      op,
      data: { session_exercise_id: set.session_exercise_id, is_warmup: true },
    };
    await apply(session, add);
    await apply(session, add);
    expect(await setsOf(session)).toHaveLength(4);
    expect((await apply(session, { kind: "set_delete", id, base: 1 })).result).toBe("ok");
    expect((await apply(session, { kind: "set_delete", id, base: 1 })).result).toBe("ok");
    expect(await setsOf(session)).toHaveLength(3);
    expect(await apply(session, { kind: "set", id, base: 1, data: done(1, 1) })).toEqual({
      result: "conflict",
      reason: "deleted",
    });
  });

  it("no marca como completada una serie sin repeticiones", async () => {
    const noReps = { weight_kg: 1, is_completed: true, completed_at: new Date().toISOString() };
    await expect(save({ force: true, data: noReps }, 1)).rejects.toThrow(/check constraint/);
  });

  it("no borra un ejercicio con series hechas que el dispositivo no conoce", async () => {
    const [row] = await rows<{ version: number }>(
      "select version from session_exercises where id = $1",
      [set.session_exercise_id],
    );
    const remove = { kind: "exercise_delete", id: set.session_exercise_id, base: row.version };
    expect(await apply(session, { ...remove, data: { known_sets: [] } })).toEqual({
      result: "conflict",
      reason: "changed",
    });
  });

  it("añadir otro ejercicio y reordenar no cambia versiones", async () => {
    const item = randomUUID();
    await apply(session, { kind: "exercise", id: item, data: { exercise_id: assisted } });
    const versions = () =>
      rows<{ id: string; version: number }>(
        "select id, version from session_exercises where session_id = $1 order by position",
        [session],
      );
    const before = await versions();
    await apply(session, {
      kind: "order",
      id: session,
      data: { ids: [item, set.session_exercise_id], previous: [set.session_exercise_id, item] },
    });
    expect(await versions()).toEqual([...before].reverse());
  });

  it("las notas tampoco se pisan entre dispositivos", async () => {
    const notes = (value: string, previous: string) =>
      apply(session, { kind: "notes", id: session, data: { notes: value, previous } });
    expect((await notes("Buenas sensaciones", "")).result).toBe("ok");
    expect(await notes("Otra cosa", "")).toEqual({ result: "conflict", reason: "changed" });
  });

  it("tras finalizar, un dispositivo atrasado no escribe sin preguntar", async () => {
    await status(session, "completed");
    const [current] = await setsOf(session);
    expect(await save({ base: current.version }, 80)).toEqual({
      result: "conflict",
      reason: "session_closed",
    });
    expect((await save({ base: current.version, history: true }, 72.5)).result).toBe("ok");
  });
});

describe("peso obligatorio en series hechas", () => {
  let bodyweight: string;

  beforeAll(async () => {
    await db.query("delete from workout_sessions");
    [{ id: bodyweight }] = await rows<{ id: string }>(
      "select id from exercises where load_type = 'bodyweight' limit 1",
    );
  });

  it("con carga externa o ayuda no se puede dar por hecha sin peso, ni borrarlo después", async () => {
    for (const exercise of [press, assisted]) {
      const { session, item, ids } = await workout(exercise, [done(40, 8)], "open");
      await expect(
        apply(session, {
          kind: "set",
          id: randomUUID(),
          data: { session_exercise_id: item, ...done(null, 8) },
        }),
      ).rejects.toThrow(/weight_required/);
      await expect(
        apply(session, { kind: "set", id: ids[0], force: true, data: done(null, 8) }),
      ).rejects.toThrow(/weight_required/);
      // Tampoco escribiendo en la tabla sin pasar por la función.
      await expect(
        as(B, () => db.query("update workout_sets set weight_kg = null where id = $1", [ids[0]])),
      ).rejects.toThrow(/weight_required/);
      // Sin marcar como hecha sí puede quedar vacía.
      expect(
        (await apply(session, { kind: "set", id: ids[0], force: true, data: { reps: 8 } })).result,
      ).toBe("ok");
      await status(session, "cancelled");
    }
  });

  it("con peso corporal vale sin lastre", async () => {
    await workout(bodyweight, [done(null, 12)]);
    expect((await history(bodyweight)).bests).toEqual([[0, 12]]);
  });

  it("un peso desconocido ya guardado no cuenta como récord de 0 kg", async () => {
    const { session, ids } = await workout(assisted, [done(25, 6)], "open");
    // Un dato así solo puede ser anterior a esta regla.
    await db.exec("alter table workout_sets disable trigger require_weight");
    await db.query("update workout_sets set weight_kg = null where id = $1", [ids[0]]);
    await db.exec("alter table workout_sets enable trigger require_weight");
    await status(session, "completed");
    expect((await history(assisted)).bests).toEqual([]);
  });
});

describe("borrar un ejercicio que otro dispositivo ha cambiado", () => {
  /** Un ejercicio con una serie hecha y otra a medias, tal como los ve un dispositivo. */
  async function seen() {
    await db.query("delete from workout_sessions");
    const { session, item, ids } = await workout(
      press,
      [done(40, 8), { weight_kg: 40, reps: null }],
      "open",
    );
    const versions = Object.fromEntries((await setsOf(session)).map((s) => [s.id, s.version]));
    const [row] = await rows<{ version: number }>(
      "select version from session_exercises where id = $1",
      [item],
    );
    const remove = (data: Record<string, unknown> = {}, force = false) =>
      apply(session, {
        kind: "exercise_delete",
        id: item,
        base: row.version,
        force,
        data: { known_versions: versions, known_ops: [], ...data },
      });
    return { session, item, ids, versions, remove };
  }
  const conflict = { result: "conflict", reason: "changed" };

  it("lo borra si no ha cambiado nada", async () => {
    const { remove } = await seen();
    expect((await remove()).result).toBe("ok");
  });

  it("avisa si se corrigió una serie ya hecha", async () => {
    const { session, ids, versions, remove } = await seen();
    await apply(session, { kind: "set", id: ids[0], base: versions[ids[0]], data: done(45, 8) });
    expect(await remove()).toEqual(conflict);
    expect(await setsOf(session)).toHaveLength(2);
    expect((await remove({}, true)).result).toBe("ok");
  });

  it("avisa si se escribió en una serie sin terminar", async () => {
    const { session, ids, versions, remove } = await seen();
    await apply(session, {
      kind: "set",
      id: ids[1],
      base: versions[ids[1]],
      data: { weight_kg: 42.5, reps: 6 },
    });
    expect(await remove()).toEqual(conflict);
  });

  it("no avisa por un cambio propio cuya respuesta se perdió", async () => {
    const { session, ids, versions, remove } = await seen();
    const lost = randomUUID();
    await apply(session, {
      kind: "set",
      id: ids[0],
      op: lost,
      base: versions[ids[0]],
      data: done(45, 8),
    });
    expect((await remove({ known_ops: [lost] })).result).toBe("ok");
  });
});

describe("orden de los ejercicios entre dos dispositivos", () => {
  const session = randomUUID();
  const [a, b, c] = [randomUUID(), randomUUID(), randomUUID()];
  const order = async () =>
    (
      await rows<{ id: string }>(
        "select id from session_exercises where session_id = $1 order by position",
        [session],
      )
    ).map((row) => row.id);
  const move = (ids: string[], previous: string[], extra: Partial<Change> = {}) =>
    apply(session, { kind: "order", id: session, data: { ids, previous }, ...extra });
  const conflict = { result: "conflict", reason: "changed" };
  const first = randomUUID();

  beforeAll(async () => {
    await db.query("delete from workout_sessions");
    await start(session, null);
    for (const id of [a, b, c]) {
      await apply(session, { kind: "exercise", id, data: { exercise_id: press } });
    }
  });

  it("no pisa el orden que puso el otro dispositivo", async () => {
    expect((await move([b, a, c], [a, b, c], { op: first })).result).toBe("ok");
    expect(await move([c, b, a], [a, b, c])).toEqual(conflict);
    expect(await order()).toEqual([b, a, c]);
  });

  it("repetir la petición no cambia nada", async () => {
    expect((await move([b, a, c], [a, b, c], { op: first })).result).toBe("ok");
    expect(await order()).toEqual([b, a, c]);
  });

  it("si la persona elige su orden, se aplica, y el reintento antiguo ya no lo deshace", async () => {
    expect((await move([c, b, a], [a, b, c], { force: true })).result).toBe("ok");
    expect(await move([b, a, c], [a, b, c], { op: first })).toEqual(conflict);
    expect(await order()).toEqual([c, b, a]);
  });

  it("si se perdió la respuesta, el siguiente movimiento propio sí se aplica", async () => {
    const lost = randomUUID();
    await move([a, c, b], [c, b, a], { op: lost });
    expect((await move([a, b, c], [c, b, a], { prior: [lost] })).result).toBe("ok");
    expect(await order()).toEqual([a, b, c]);
  });
});

describe("memoria por ejercicio", () => {
  let first: Awaited<ReturnType<typeof workout>>;

  beforeAll(async () => {
    await db.query("delete from workout_sessions");
  });

  it("sin datos devuelve listas vacías", async () => {
    expect(await history(press)).toEqual({ sessions: [], bests: [] });
  });

  it("excluye calentamientos de los récords y series sin completar", async () => {
    first = await workout(press, [
      done(100, 5, { is_warmup: true }),
      done(60, 10),
      done(60, 12),
      done(70, 8),
      { weight_kg: 90, reps: 3, is_completed: false },
    ]);
    const result = await history(press);
    expect(result.bests).toEqual([
      [60, 12],
      [70, 8],
    ]);
    expect(result.sessions).toHaveLength(1);
    expect(result.sessions[0].sets).toHaveLength(4);
  });

  it("excluye sesiones canceladas y las que siguen abiertas", async () => {
    await workout(press, [done(150, 1)], "cancelled");
    const open = await workout(press, [done(140, 1)], "open");
    expect((await history(press)).bests.at(-1)).toEqual([70, 8]);
    await status(open.session, "cancelled");
  });

  it("une el ejercicio aunque venga de otra rutina, y sobrevive a borrarla", async () => {
    const session = randomUUID();
    await start(session, day);
    const [set] = await setsOf(session);
    await apply(session, { kind: "set", id: set.id, base: set.version, data: done(75, 6) });
    await status(session, "completed");
    await as(B, async () => {
      await db.query("update routines set is_archived = true where id = $1", [routine]);
      await db.query("delete from routines where id = $1", [routine]);
    });
    const result = await history(press);
    expect(result.sessions).toHaveLength(2);
    expect(result.sessions[0].session_id).toBe(session);
    expect(result.bests.at(-1)).toEqual([75, 6]);
  });

  it("se recalcula al corregir o borrar registros antiguos", async () => {
    const [target] = (await setsOf(first.session)).filter((s) => s.id === first.ids[3]);
    await apply(first.session, {
      kind: "set",
      id: target.id,
      base: target.version,
      history: true,
      data: done(80, 8),
    });
    expect((await history(press)).bests.at(-1)).toEqual([80, 8]);
    await apply(first.session, { kind: "set_delete", id: target.id, force: true, history: true });
    expect((await history(press)).bests.at(-1)).toEqual([75, 6]);
  });

  it("se recalcula al borrar un entrenamiento entero", async () => {
    const heavy = await workout(press, [done(200, 1)]);
    expect((await history(press)).bests.at(-1)).toEqual([200, 1]);
    await as(B, () => db.query("delete from workout_sessions where id = $1", [heavy.session]));
    expect((await history(press)).bests.at(-1)).toEqual([75, 6]);
  });

  it("con peso corporal separa las marcas sin lastre y con lastre, sin calentamientos", async () => {
    const [{ id }] = await rows<{ id: string }>(
      "select id from exercises where load_type = 'bodyweight' limit 1",
    );
    await workout(id, [done(null, 12), done(0, 15), done(10, 6), done(20, 9, { is_warmup: true })]);
    expect((await history(id)).bests).toEqual([
      [0, 15],
      [10, 6],
    ]);
  });

  it("A no ve el historial de B", async () => {
    expect(await history(press, A)).toEqual({ sessions: [], bests: [] });
  });
});
