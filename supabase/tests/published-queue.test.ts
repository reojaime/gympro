// Lo que la app publicada (3a20c9b) pueda tener pendiente en un móvil, enviado por el
// código nuevo (cola y acción de servidor) contra la base de datos real, en local.
import { randomUUID } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { saveChange } from "@/features/workouts/actions";
import {
  acknowledge,
  asSent,
  nextToSend,
  readQueue,
  reject,
  type Change,
} from "@/features/workouts/queue";

const B = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const here = (path: string) => fileURLToPath(new URL(path, import.meta.url));
const readSql = (path: string) => readFileSync(here(path), "utf8");

const server = vi.hoisted(() => ({
  apply: null as null | ((session: string, change: unknown) => Promise<unknown>),
}));
vi.mock("@/lib/user-db", () => ({
  userDb: async () => ({
    user: { id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb" },
    supabase: {
      rpc: async (_: string, args: { p_session_id: string; p_change: unknown }) => {
        try {
          return { data: await server.apply!(args.p_session_id, args.p_change), error: null };
        } catch (error) {
          const { message, code } = error as { message: string; code?: string };
          return { data: null, error: { message, code } };
        }
      },
    },
  }),
}));

let db: PGlite;

async function asB<T>(run: () => Promise<T>) {
  await db.query("select set_config('request.jwt.claim.sub', $1, false)", [B]);
  await db.exec("set role authenticated");
  try {
    return await run();
  } finally {
    await db.exec("reset role");
  }
}
const apply = (session: string, change: unknown) =>
  asB(async () => {
    const result = await db.query<{ r: { result: string; version?: number } }>(
      "select apply_workout_change($1, $2::jsonb) as r",
      [session, JSON.stringify(change)],
    );
    return result.rows[0].r;
  });

beforeAll(async () => {
  db = new PGlite();
  await db.exec(readSql("./supabase-stub.sql"));
  for (const file of readdirSync(here("../migrations")).sort()) {
    await db.exec(readSql(`../migrations/${file}`));
  }
  await db.query("insert into auth.users (id, email) values ($1, 'b@example.test')", [B]);
  server.apply = apply;
});

afterAll(async () => {
  await db.close();
});

describe("cola pendiente de la versión publicada", () => {
  it("se envía entera: nada se duplica, nada se fuerza y lo que choca queda a la vista", async () => {
    const session = randomUUID();
    const item = randomUUID();
    const press = (
      await db.query<{ id: string }>("select id from exercises where slug = 'press-banca-barra'")
    ).rows[0].id;
    await asB(() => db.query("select start_workout($1, null)", [session]));
    const create = (kind: string, id: string, data: Record<string, unknown>) =>
      apply(session, { kind, id, op: randomUUID(), base: 0, prior: [], data });
    await create("exercise", item, { exercise_id: press });
    const values = (weight: number, reps: number) => ({
      session_exercise_id: item,
      weight_kg: weight,
      reps,
      rir: null,
      rpe: null,
      is_warmup: false,
      is_completed: true,
      completed_at: "2026-12-11T18:00:00.000Z",
      rest_ends_at: null,
    });
    const [retried, removed, forced, asking] = [1, 2, 3, 4].map(() => randomUUID());
    for (const id of [retried, removed, forced, asking]) await create("set", id, values(60, 8));

    // Una corrección que llegó al servidor sin que el móvil recibiera la respuesta.
    const lost = randomUUID();
    await apply(session, {
      kind: "set",
      id: retried,
      op: lost,
      base: 1,
      prior: [],
      data: values(62.5, 8),
    });
    // Otro dispositivo cambió la serie que este móvil quería «forzar».
    await apply(session, {
      kind: "set",
      id: forced,
      op: randomUUID(),
      base: 1,
      prior: [],
      data: values(100, 3),
    });

    const published: Change[] = [
      // Encima de la anterior, con su antecedente.
      { kind: "set", id: retried, op: randomUUID(), base: 1, prior: [lost], data: values(65, 7) },
      { kind: "set_delete", id: removed, op: randomUUID(), base: 1, prior: [], data: {} },
      {
        kind: "notes",
        id: session,
        op: randomUUID(),
        base: 0,
        prior: [],
        data: { notes: "bien", previous: "" },
      },
      {
        kind: "set",
        id: forced,
        op: randomUUID(),
        base: 1,
        prior: [],
        data: values(70, 5),
        force: true,
        sent: true,
      },
      {
        kind: "set",
        id: asking,
        op: randomUUID(),
        base: 1,
        prior: [],
        data: values(80, 3),
        conflict: "changed",
        sent: true,
      },
    ];
    const key = `gympro:pendiente:${B}:${session}`;
    const storage = { getItem: (k: string) => (k === key ? JSON.stringify(published) : null) };

    let queue = asSent(readQueue(B, session, storage as unknown as Storage)!);
    for (let next = nextToSend(queue); next; next = nextToSend(queue)) {
      const result = await saveChange(B, session, next);
      if (result.result === "ok") queue = acknowledge(queue, next, result.version);
      else if (result.result === "conflict") queue = reject(queue, next, result.reason);
      else throw new Error(result.result);
    }

    expect(queue.map((c) => [c.id, c.conflict])).toEqual([
      [forced, "changed"],
      [asking, "changed"],
    ]);
    const sets = await db.query<{ id: string; weight_kg: string; reps: number }>(
      "select id, weight_kg, reps from workout_sets order by position",
    );
    expect(sets.rows.map((s) => [s.id, Number(s.weight_kg), s.reps])).toEqual([
      [retried, 65, 7],
      [forced, 100, 3],
      [asking, 60, 8],
    ]);
    const notes = await db.query<{ notes: string }>(
      "select notes from workout_sessions where id = $1",
      [session],
    );
    expect(notes.rows[0].notes).toBe("bien");
  });
});

describe("D04-R1: una operación dañada no borra nada guardado", () => {
  const session = randomUUID();
  const item = randomUUID();
  const row = randomUUID();
  const saved = async () => ({
    sets: (await db.query("select weight_kg, reps, is_completed, version from workout_sets order by id")).rows,
    exercises: (await db.query("select target_weight_kg, notes, version from session_exercises order by id")).rows,
    notes: (await db.query("select notes from workout_sessions where id = $1", [session])).rows,
  });
  const values = {
    session_exercise_id: item,
    weight_kg: 60,
    reps: 8,
    rir: null,
    rpe: null,
    is_warmup: false,
    is_completed: true,
    completed_at: "2026-12-11T18:00:00.000Z",
    rest_ends_at: null,
  };
  const set: Change = { kind: "set", id: row, op: randomUUID(), base: 1, prior: [], data: {} };

  beforeAll(async () => {
    await db.exec("delete from workout_sessions");
    const press = (
      await db.query<{ id: string }>("select id from exercises where slug = 'press-banca-barra'")
    ).rows[0].id;
    await asB(() => db.query("select start_workout($1, null)", [session]));
    const base = { op: randomUUID(), base: 0, prior: [] };
    await apply(session, {
      ...base,
      kind: "exercise",
      id: item,
      data: { exercise_id: press, target_weight_kg: 60, notes: "agarre cerrado" },
    });
    await apply(session, { ...base, op: randomUUID(), kind: "set", id: row, data: values });
    await apply(session, {
      ...base,
      op: randomUUID(),
      kind: "notes",
      id: session,
      data: { notes: "buen día", previous: "" },
    });
  });

  it.each([
    ["una serie con los datos vacíos", set],
    ["las opciones de un ejercicio vacías", { ...set, kind: "exercise" as const, id: item }],
    ["unas notas vacías", { ...set, kind: "notes" as const, id: session, base: 0 }],
  ])("%s", async (_, change) => {
    const before = await saved();
    const result = await saveChange(B, session, { ...change, op: randomUUID() });
    expect(await saved()).toEqual(before);
    expect(result).toEqual({ result: "error", permanent: true });
  });

  it("guardada en el dispositivo, ni siquiera sale", async () => {
    const stored = { ...set, set: { id: row, exerciseRowId: item, position: 0, weight: 60, reps: 8, rir: null, rpe: null, warmup: false, completed: true, completedAt: values.completed_at, restEndsAt: null, version: 1 } };
    const memory = new Map([[`gympro:pendiente:${B}:${session}`, JSON.stringify([stored])]]);
    const storage = {
      getItem: (k: string) => memory.get(k) ?? null,
      setItem: (k: string, v: string) => void memory.set(k, v),
      removeItem: (k: string) => void memory.delete(k),
    };
    const queue = readQueue(B, session, storage as unknown as Storage)!;
    expect(nextToSend(queue)).toBeUndefined();
    expect(memory.get(`gympro:danada:${B}:${session}`)).toContain(set.op);
  });
});
