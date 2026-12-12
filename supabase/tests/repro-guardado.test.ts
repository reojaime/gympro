// Etapa 0: reproducciones en PostgreSQL aislado (PGlite), con datos inventados.
// Cada prueba "REPRODUCE" PASA mientras el defecto exista.
import { createHash, randomUUID } from "node:crypto";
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

async function as<T>(userId: string, run: () => Promise<T>) {
  await db.query("select set_config('request.jwt.claim.sub', $1, false)", [userId]);
  await db.exec("set role authenticated");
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
const apply = (session: string, change: Record<string, unknown>, user = B) =>
  as(user, async () => {
    const [row] = await rows<{ r: Result }>("select apply_workout_change($1, $2::jsonb) as r", [
      session,
      JSON.stringify({ op: randomUUID(), base: 0, prior: [], ...change }),
    ]);
    return row.r;
  });

/** Un entrenamiento abierto con un ejercicio; cierra el anterior de ese usuario. */
async function workout(user = B) {
  const open = await rows<{ id: string }>(
    "select id from workout_sessions where user_id = $1 and status in ('active','paused')",
    [user],
  );
  for (const { id } of open) {
    await as(user, () => db.query("select set_workout_status($1, 'cancelled')", [id]));
  }
  const session = randomUUID();
  const item = randomUUID();
  await as(user, () => db.query("select start_workout($1, null)", [session]));
  await apply(session, { kind: "exercise", id: item, data: { exercise_id: press } }, user);
  return { session, item };
}
const newSet = (item: string, extra: Record<string, unknown> = {}) => ({
  kind: "set",
  id: randomUUID(),
  op: randomUUID(),
  data: { session_exercise_id: item, weight_kg: 60, reps: 8, is_completed: false, ...extra },
});
const setCount = async (id: string) =>
  (await rows("select 1 from workout_sets where id = $1", [id])).length;
const notesOf = async (session: string) =>
  (await rows<{ notes: string }>("select notes from workout_sessions where id = $1", [session]))[0]
    .notes;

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
});
afterAll(async () => {
  await db.close();
});

describe("la base publicada coincide con las migraciones del repositorio", () => {
  // md5(prosrc) leído en producción el 2026-12-12 (solo catálogo, sin datos).
  const PRODUCTION: Record<string, string> = {
    "public.apply_workout_change": "528d054c25722bd4d27edbc4426a8e62",
    "public.set_workout_status": "f772f85b61a2fcee5a79b826c16b58b0",
    "public.start_workout": "be546fe0dc9016246afdbec06478aed4",
    "private.bump_version": "6642081b61423acea9267ada60320e1a",
    "private.require_weight": "2bc52e2aca85bdeeb2cbcd965a4fc31e",
    "private.delete_account": "a1840d4e7261798aa901a0bc416bb2a0",
  };
  it("funciones de guardado idénticas", async () => {
    const local = await rows<{ name: string; src: string }>(
      `select n.nspname || '.' || p.proname as name, p.prosrc as src
       from pg_proc p join pg_namespace n on n.oid = p.pronamespace
       where n.nspname in ('public','private')`,
    );
    for (const [name, md5] of Object.entries(PRODUCTION)) {
      const src = local.find((f) => f.name === name)!.src.replaceAll("\r", "");
      expect(createHash("md5").update(src).digest("hex"), name).toBe(md5);
    }
  });
});

describe("REPRODUCE: defectos del servidor", () => {
  it("P9: un alta repetida recrea una serie que se había borrado", async () => {
    const { session, item } = await workout();
    const alta = newSet(item);
    await apply(session, alta);
    await apply(session, { kind: "set_delete", id: alta.id, base: 1 });
    expect(await setCount(alta.id)).toBe(0);
    expect((await apply(session, alta)).result).toBe("ok");
    expect(await setCount(alta.id)).toBe(1);
  });

  it("N7: un alta que llega después de su borrado crea la serie borrada", async () => {
    const { session, item } = await workout();
    const alta = newSet(item);
    expect(
      (await apply(session, { kind: "set_delete", id: alta.id, prior: [alta.op] })).result,
    ).toBe("ok");
    await apply(session, alta);
    expect(await setCount(alta.id)).toBe(1);
  });

  it("N7: notas A → B → A; la B retrasada gana", async () => {
    const { session } = await workout();
    const notes = (text: string, previous: string, extra = {}) =>
      apply(session, { kind: "notes", id: session, data: { notes: text, previous }, ...extra });
    await notes("A", "");
    const opB = randomUUID();
    await notes("A", "A", { prior: [opB] });
    expect((await notes("B", "A", { op: opB })).result).toBe("ok");
    expect(await notesOf(session)).toBe("B");
  });

  it("P10: repetir algo ya aplicado tras cerrar el entrenamiento da conflicto", async () => {
    const { session, item } = await workout();
    const alta = newSet(item);
    await apply(session, alta);
    await as(B, () => db.query("select set_workout_status($1, 'completed')", [session]));
    expect(await apply(session, alta)).toEqual({ result: "conflict", reason: "session_closed" });
  });

  it("N1: quitar un ejercicio borra sin avisar series de otro dispositivo sin peso ni reps", async () => {
    const { session, item } = await workout();
    const vista = newSet(item);
    await apply(session, vista);
    const otra = newSet(item, { weight_kg: null, reps: null, rir: 2, is_warmup: true });
    await apply(session, otra);
    const result = await apply(session, {
      kind: "exercise_delete",
      id: item,
      base: 1,
      data: { known_versions: { [vista.id]: 1 }, known_ops: [] },
    });
    expect(result.result).toBe("ok");
    expect(await setCount(otra.id)).toBe(0);
  });

  it("N2: reordenar mueve un ejercicio añadido en otro dispositivo sin avisar", async () => {
    const { session, item: a } = await workout();
    const b = randomUUID();
    const c = randomUUID();
    await apply(session, { kind: "exercise", id: b, data: { exercise_id: press } });
    await apply(session, { kind: "exercise", id: c, data: { exercise_id: press } });
    await apply(session, { kind: "order", id: session, data: { ids: [a, c, b], previous: [a, b, c] } });
    const result = await apply(session, {
      kind: "order",
      id: session,
      data: { ids: [b, a], previous: [a, b] },
    });
    expect(result.result).toBe("ok");
    const order = await rows<{ id: string }>(
      "select id from session_exercises where session_id = $1 order by position",
      [session],
    );
    expect(order.map((r) => r.id)).toEqual([b, a, c]);
  });

  it("N4: RIR 1,25 se guarda como 1,3 sin avisar", async () => {
    const { session, item } = await workout();
    const alta = newSet(item, { rir: 1.25 });
    await apply(session, alta);
    const [row] = await rows<{ rir: string }>("select rir from workout_sets where id = $1", [alta.id]);
    expect(Number(row.rir)).toBe(1.3);
  });

  it("P6: forzar pisa una versión que la persona no ha visto", async () => {
    const { session, item } = await workout();
    const alta = newSet(item);
    await apply(session, alta);
    await apply(session, { ...alta, op: randomUUID(), base: 1, data: { ...alta.data, reps: 12 } });
    const forced = await apply(session, {
      ...alta,
      op: randomUUID(),
      base: 1,
      force: true,
      data: { ...alta.data, reps: 3 },
    });
    expect(forced.result).toBe("ok");
    const [row] = await rows<{ reps: number }>("select reps from workout_sets where id = $1", [alta.id]);
    expect(row.reps).toBe(3);
  });
});

describe("VIABILIDAD: «Guardar lo mío» sin forzar, con el SQL actual", () => {
  it("versión cambiada: base = la que se enseña, y si cambia otra vez vuelve a preguntar", async () => {
    const { session, item } = await workout();
    const alta = newSet(item);
    await apply(session, alta);
    await apply(session, { ...alta, op: randomUUID(), base: 1 });
    expect((await apply(session, { ...alta, op: randomUUID(), base: 2 })).result).toBe("ok");
    expect((await apply(session, { ...alta, op: randomUUID(), base: 2 })).result).toBe("conflict");
  });

  it("fila borrada: identificador nuevo", async () => {
    const { session, item } = await workout();
    expect((await apply(session, { ...newSet(item), base: 0 })).result).toBe("ok");
  });

  it("entrenamiento cerrado: history en vez de force", async () => {
    const { session, item } = await workout();
    await as(B, () => db.query("select set_workout_status($1, 'completed')", [session]));
    expect((await apply(session, { ...newSet(item), history: true })).result).toBe("ok");
  });

  it("notas y orden: previous = lo que enseña la tarjeta", async () => {
    const { session, item } = await workout();
    await apply(session, { kind: "notes", id: session, data: { notes: "otro", previous: "" } });
    expect(
      (await apply(session, { kind: "notes", id: session, data: { notes: "mío", previous: "otro" } }))
        .result,
    ).toBe("ok");
    const b = randomUUID();
    await apply(session, { kind: "exercise", id: b, data: { exercise_id: press } });
    expect(
      (await apply(session, { kind: "order", id: session, data: { ids: [b, item], previous: [item, b] } }))
        .result,
    ).toBe("ok");
  });

  it("quitar ejercicio: con las versiones que se enseñan", async () => {
    const { session, item } = await workout();
    const alta = newSet(item);
    await apply(session, alta);
    await apply(session, { ...alta, op: randomUUID(), base: 1 });
    const result = await apply(session, {
      kind: "exercise_delete",
      id: item,
      base: 1,
      data: { known_versions: { [alta.id]: 2 }, known_ops: [] },
    });
    expect(result.result).toBe("ok");
  });
});

describe("AISLAMIENTO entre las dos cuentas", () => {
  it("una cuenta no puede leer ni cambiar el entrenamiento de la otra", async () => {
    const theirs = await workout(B);
    const alta = newSet(theirs.item);
    await apply(theirs.session, alta, B);

    expect(await apply(theirs.session, { ...alta, op: randomUUID(), base: 1, force: true }, A)).toEqual(
      { result: "conflict", reason: "session_missing" },
    );
    const mine = await workout(A);
    expect(
      await apply(mine.session, { kind: "set_delete", id: alta.id, base: 1, force: true }, A),
    ).toEqual({ result: "ok" });
    expect((await apply(mine.session, newSet(theirs.item), A)).result).toBe("conflict");
    // Reutilizar el identificador de la serie ajena dentro de lo propio no la toca.
    const copia = { ...alta, op: randomUUID(), data: { ...alta.data, session_exercise_id: mine.item } };
    await expect(apply(mine.session, copia, A)).rejects.toThrow();
    expect(
      await as(A, () => rows("select 1 from workout_sets where id = $1", [alta.id])),
    ).toHaveLength(0);
    expect(await setCount(alta.id)).toBe(1);
  });
});

describe("REVISIÓN DEL PLAN: correcciones comprobadas con el SQL actual", () => {
  const removeExercise = (session: string, item: string, knownOps: string[]) =>
    apply(session, {
      kind: "exercise_delete",
      id: item,
      base: 1,
      data: { known_versions: {}, known_ops: knownOps },
    });

  it("quitar ejercicio enviando antes sus series: no hay conflicto", async () => {
    const { session, item } = await workout();
    const alta = newSet(item);
    await apply(session, alta);
    expect((await removeExercise(session, item, [alta.op])).result).toBe("ok");
  });

  it("si el borrado choca y se descarta, las series ya están guardadas", async () => {
    const { session, item } = await workout();
    const deOtro = newSet(item);
    await apply(session, deOtro);
    const mia = newSet(item);
    await apply(session, mia);
    expect((await removeExercise(session, item, [mia.op])).result).toBe("conflict");
    expect(await setCount(mia.id)).toBe(1);
  });

  it("serie de un ejercicio borrado: un identificador nuevo no basta", async () => {
    const { session, item } = await workout();
    await removeExercise(session, item, []);
    expect(await apply(session, newSet(item))).toEqual({ result: "conflict", reason: "deleted" });
  });

  it("recrear antes el ejercicio, con identificador nuevo, sí la recupera", async () => {
    const { session, item } = await workout();
    await removeExercise(session, item, []);
    const nuevo = randomUUID();
    await apply(session, { kind: "exercise", id: nuevo, data: { exercise_id: press } });
    expect((await apply(session, newSet(nuevo))).result).toBe("ok");
  });
});
