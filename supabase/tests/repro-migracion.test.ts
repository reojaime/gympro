// Etapa 0: el borrador de migración, en PostgreSQL aislado (PGlite) y datos
// inventados. Nada de esto toca Supabase.
import { createHash, randomUUID } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const here = (path: string) => fileURLToPath(new URL(path, import.meta.url));
const readSql = (path: string) => readFileSync(here(path), "utf8");

const A = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const B = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const PRODUCTION_MD5 = "528d054c25722bd4d27edbc4426a8e62";

type Change = Record<string, unknown> & { kind: string; id: string; op: string };
type Result = { result: string; reason?: string; version?: number; replayed?: boolean };

function database(migrated: boolean) {
  let db: PGlite;
  let press = "";
  const rows = async <T = Record<string, unknown>>(sql: string, params: unknown[] = []) =>
    (await db.query<T>(sql, params)).rows;
  async function as<T>(user: string, run: () => Promise<T>, role = "authenticated") {
    await db.query("select set_config('request.jwt.claim.sub', $1, false)", [user]);
    await db.exec(`set role ${role}`);
    try {
      return await run();
    } finally {
      await db.exec("reset role");
      await db.query("select set_config('request.jwt.claim.sub', '', false)");
    }
  }
  const apply = (session: string, change: Change, user = B) =>
    as(user, async () => {
      const [row] = await rows<{ r: Result }>("select apply_workout_change($1, $2::jsonb) as r", [
        session,
        JSON.stringify({ base: 0, prior: [], data: {}, ...change }),
      ]);
      return row.r;
    });
  const newExercise = (id = randomUUID()): Change => ({
    kind: "exercise",
    id,
    op: randomUUID(),
    data: { exercise_id: press, rest_seconds: 90, notes: "" },
  });
  async function workout(user = B) {
    const open = await rows<{ id: string }>(
      "select id from workout_sessions where user_id = $1 and status in ('active','paused')",
      [user],
    );
    for (const { id } of open) {
      await as(user, () => db.query("select set_workout_status($1, 'cancelled')", [id]));
    }
    const session = randomUUID();
    await as(user, () => db.query("select start_workout($1, null)", [session]));
    const exercise = newExercise();
    await apply(session, exercise, user);
    return { session, item: exercise.id };
  }
  return {
    apply,
    rows,
    as,
    workout,
    newExercise,
    get db() {
      return db;
    },
    async start() {
      db = new PGlite();
      await db.exec(readSql("./supabase-stub.sql"));
      for (const file of readdirSync(here("../migrations")).sort()) {
        await db.exec(readSql(`../migrations/${file}`));
      }
      if (migrated) await db.exec(readSql("../../docs/propuesta-migracion/guardado.sql"));
      for (const [id, email] of [
        [A, "a@example.test"],
        [B, "b@example.test"],
      ]) {
        await db.query("insert into auth.users (id, email) values ($1, $2)", [id, email]);
      }
      [{ id: press }] = await rows<{ id: string }>(
        "select id from exercises where slug = 'press-banca-barra'",
      );
    },
    stop: () => db.close(),
  };
}
type Db = ReturnType<typeof database>;

const nuevo = database(true);
const viejo = database(false);
beforeAll(async () => {
  await nuevo.start();
  await viejo.start();
}, 120_000);
afterAll(async () => {
  await nuevo.stop();
  await viejo.stop();
});

const setData = (item: string, reps: number) => ({
  session_exercise_id: item,
  weight_kg: 60,
  reps,
  is_completed: false,
});

/**
 * Lo que manda la app cuando se corrige algo sin haber recibido respuesta: cada
 * orden sustituye a la anterior y declara en `prior` las anteriores. La última es
 * lo que la persona quiere.
 */
type Chain = (db: Db) => Promise<{
  session: string;
  ops: Change[];
  state: () => Promise<unknown>;
  wanted: unknown;
}>;
const chain = (steps: Omit<Change, "op" | "prior">[]): Change[] => {
  const ops: Change[] = [];
  for (const step of steps) {
    ops.push({ ...step, op: randomUUID(), prior: ops.map((o) => o.op) } as unknown as Change);
  }
  return ops;
};
const reps = (db: Db, id: string) => async () =>
  (await db.rows<{ reps: number }>("select reps from workout_sets where id = $1", [id]))[0]?.reps ??
  null;

const CHAINS: Record<string, Chain> = {
  "serie nueva 8 → 10 → 12": async (db) => {
    const { session, item } = await db.workout();
    const id = randomUUID();
    const ops = chain([8, 10, 12].map((n) => ({ kind: "set", id, data: setData(item, n) })));
    return { session, ops, state: reps(db, id), wanted: 12 };
  },
  "serie guardada 8 → 10 → 8": async (db) => {
    const { session, item } = await db.workout();
    const id = randomUUID();
    await db.apply(session, { kind: "set", id, op: randomUUID(), data: setData(item, 5) });
    const ops = chain([8, 10, 8].map((n) => ({ kind: "set", id, base: 1, data: setData(item, n) })));
    return { session, ops, state: reps(db, id), wanted: 8 };
  },
  "serie nueva, corregida y borrada": async (db) => {
    const { session, item } = await db.workout();
    const id = randomUUID();
    const ops = chain([
      { kind: "set", id, data: setData(item, 8) },
      { kind: "set", id, data: setData(item, 10) },
      { kind: "set_delete", id, data: {} },
    ]);
    return { session, ops, state: reps(db, id), wanted: null };
  },
  "opciones del ejercicio 90 → 120 → 90": async (db) => {
    const { session, item } = await db.workout();
    const ops = chain(
      [120, 90].map((rest) => ({
        kind: "exercise",
        id: item,
        base: 1,
        data: { rest_seconds: rest, notes: "" },
      })),
    );
    const state = async () =>
      (
        await db.rows<{ r: number }>("select rest_seconds as r from session_exercises where id = $1", [
          item,
        ])
      )[0].r;
    return { session, ops, state, wanted: 90 };
  },
  "notas vacías → B → vacías": async (db) => {
    const { session } = await db.workout();
    const ops = chain(
      ["B", ""].map((notes) => ({
        kind: "notes",
        id: session,
        data: { notes, previous: "", ...(db === nuevo ? { rev: 0 } : {}) },
      })),
    );
    const state = async () =>
      (await db.rows<{ n: string }>("select notes as n from workout_sessions where id = $1", [session]))[0]
        .n;
    return { session, ops, state, wanted: "" };
  },
  "orden AB → BA → AB": async (db) => {
    const { session, item } = await db.workout();
    const other = db.newExercise();
    await db.apply(session, other);
    const before = [item, other.id];
    const ops = chain(
      [[other.id, item], before].map((ids) => ({
        kind: "order",
        id: session,
        data: { ids, previous: before, ...(db === nuevo ? { rev: 0 } : {}) },
      })),
    );
    const state = async () =>
      (
        await db.rows<{ id: string }>(
          "select id from session_exercises where session_id = $1 order by position",
          [session],
        )
      ).map((r) => r.id);
    return { session, ops, state, wanted: before };
  },
};

const permutations = <T>(list: T[]): T[][] =>
  list.length < 2
    ? [list]
    : list.flatMap((x, i) =>
        permutations([...list.slice(0, i), ...list.slice(i + 1)]).map((rest) => [x, ...rest]),
      );

/** Órdenes de llegada en los que no queda lo último que quiso la persona. */
async function lost(db: Db, make: Chain) {
  let bad = 0;
  const size = (await make(db)).ops.length;
  const orders = permutations([...Array(size).keys()]);
  for (const order of orders) {
    const { session, ops, state, wanted } = await make(db);
    // Todas en ese orden, y después todas repetidas (reintentos atrasados).
    for (const i of [...order, ...order]) await db.apply(session, ops[i]);
    if (JSON.stringify(await state()) !== JSON.stringify(wanted)) bad++;
  }
  return { bad, of: orders.length };
}

describe("peticiones atrasadas, en todos los órdenes de llegada", () => {
  const before: Record<string, string> = {};
  for (const [name, make] of Object.entries(CHAINS)) {
    it(`con la migración no se pierde lo último: ${name}`, async () => {
      const old = await lost(viejo, make);
      before[name] = `${old.bad} de ${old.of}`;
      expect((await lost(nuevo, make)).bad).toBe(0);
    }, 120_000);
  }
  it("sin la migración, estos son los órdenes que pierden lo último", () => {
    console.log(JSON.stringify(before, null, 1));
    expect(before["serie nueva 8 → 10 → 12"]).toBe("0 de 6");
    expect(before["serie guardada 8 → 10 → 8"]).toBe("0 de 6");
  });
});

describe("defectos del servidor con la migración", () => {
  const set = (item: string, extra: Record<string, unknown> = {}): Change => ({
    kind: "set",
    id: randomUUID(),
    op: randomUUID(),
    data: { ...setData(item, 8), ...extra },
  });
  const count = async (id: string) =>
    (await nuevo.rows("select 1 from workout_sets where id = $1", [id])).length;

  it("P9 y N7: ni un alta repetida ni una atrasada recrean lo borrado", async () => {
    const { session, item } = await nuevo.workout();
    const alta = set(item);
    await nuevo.apply(session, alta);
    await nuevo.apply(session, { kind: "set_delete", id: alta.id, op: randomUUID(), base: 1 });
    expect((await nuevo.apply(session, alta)).replayed).toBe(true);
    // Alta que no llega hasta después y que el borrado no declaró en `prior`.
    const tarde = set(item);
    await nuevo.apply(session, { kind: "set_delete", id: tarde.id, op: randomUUID() });
    expect((await nuevo.apply(session, tarde)).reason).toBe("deleted");
    expect(await count(alta.id)).toBe(0);
    expect(await count(tarde.id)).toBe(0);
  });

  it("P10: repetir algo ya aplicado tras cerrar devuelve el resultado de entonces", async () => {
    const { session, item } = await nuevo.workout();
    const alta = set(item);
    const first = await nuevo.apply(session, alta);
    await nuevo.as(B, () => nuevo.db.query("select set_workout_status($1,'completed')", [session]));
    expect(await nuevo.apply(session, alta)).toEqual({ ...first, replayed: true });
  });

  it("N1: quitar un ejercicio avisa de una serie ajena aunque no tenga peso", async () => {
    const { session, item } = await nuevo.workout();
    const otra = set(item, { weight_kg: null, reps: null, rir: 2 });
    await nuevo.apply(session, otra);
    const del: Change = {
      kind: "exercise_delete",
      id: item,
      op: randomUUID(),
      base: 1,
      data: { known_versions: {}, known_ops: [] },
    };
    expect((await nuevo.apply(session, del)).reason).toBe("changed");
    expect(await count(otra.id)).toBe(1);
  });

  it("«force» no sirve: ni pisa una versión ni reabre un entrenamiento cerrado", async () => {
    const { session, item } = await nuevo.workout();
    const alta = set(item);
    await nuevo.apply(session, alta);
    await nuevo.apply(session, { ...alta, op: randomUUID(), base: 1, data: setData(item, 12) });
    const forced = { ...alta, op: randomUUID(), base: 1, force: true, data: setData(item, 3) };
    expect((await nuevo.apply(session, forced)).reason).toBe("changed");
    await nuevo.as(B, () => nuevo.db.query("select set_workout_status($1,'completed')", [session]));
    expect((await nuevo.apply(session, { ...set(item), force: true })).reason).toBe("session_closed");
    expect((await reps(nuevo, alta.id)()) as number).toBe(12);
  });

  it("el mismo identificador con otro contenido no se da por guardado", async () => {
    const { session, item } = await nuevo.workout();
    const alta = set(item);
    await nuevo.apply(session, alta);
    expect((await nuevo.apply(session, { ...alta, data: setData(item, 99) })).result).toBe("conflict");
  });

  it("un error de la función de siempre no deja registro y se puede reintentar", async () => {
    const { session, item } = await nuevo.workout();
    const bad = set(item, { weight_kg: null, is_completed: true });
    await expect(nuevo.apply(session, bad)).rejects.toThrow(/weight_required/);
    await expect(nuevo.apply(session, bad)).rejects.toThrow(/weight_required/);
    expect(await nuevo.rows("select 1 from workout_ops where id = $1", [bad.op])).toHaveLength(0);
  });

  it("una cuenta no ve, usa ni falsifica el registro de la otra", async () => {
    const theirs = await nuevo.workout(B);
    const alta = set(theirs.item);
    await nuevo.apply(theirs.session, alta, B);
    expect(await nuevo.as(A, () => nuevo.rows("select 1 from workout_ops"))).toHaveLength(0);
    expect((await nuevo.apply(theirs.session, alta, A)).reason).toBe("session_missing");
    await expect(
      nuevo.as(A, () =>
        nuevo.db.query(
          "insert into workout_ops (id,user_id,session_id,result) values ($1,$2,$3,'{}')",
          [randomUUID(), B, theirs.session],
        ),
      ),
    ).rejects.toThrow(/row-level security/);
    await expect(
      nuevo.as(B, () => nuevo.db.query("update workout_ops set result = '{}'")),
    ).rejects.toThrow(/permission denied/);
    await expect(
      nuevo.as(B, () => nuevo.db.query("delete from workout_ops")),
    ).rejects.toThrow(/permission denied/);
    await expect(
      nuevo.as("", () => nuevo.db.query("select apply_workout_change($1,'{}')", [theirs.session]), "anon"),
    ).rejects.toThrow(/permission denied/);
  });

  it("borrar el entrenamiento borra su registro y después responde «no existe»", async () => {
    const { session, item } = await nuevo.workout();
    const alta = set(item);
    await nuevo.apply(session, alta);
    await nuevo.as(B, () => nuevo.db.query("select set_workout_status($1,'completed')", [session]));
    await nuevo.as(B, () => nuevo.db.query("delete from workout_sessions where id = $1", [session]));
    expect(await nuevo.rows("select 1 from workout_ops where session_id = $1", [session])).toHaveLength(0);
    expect(await nuevo.rows("select 1 from workout_sets where id = $1", [alta.id])).toHaveLength(0);
    expect((await nuevo.apply(session, alta)).reason).toBe("session_missing");
  });
});

describe("notas y orden con número de revisión", () => {
  const notes = (session: string, value: string, previous: string, rev?: number): Change => ({
    kind: "notes",
    id: session,
    op: randomUUID(),
    data: { notes: value, previous, ...(rev === undefined ? {} : { rev }) },
  });
  const text = async (session: string) =>
    (await nuevo.rows<{ n: string }>("select notes as n from workout_sessions where id = $1", [session]))[0]
      .n;

  it("otro dispositivo cambia y vuelve a dejarlo vacío: el envío atrasado no se aplica", async () => {
    const { session } = await nuevo.workout();
    const late = notes(session, "B", "", 0);
    expect(await nuevo.apply(session, notes(session, "C", "", 0))).toMatchObject({ result: "ok", rev: 1 });
    expect(await nuevo.apply(session, notes(session, "", "C", 1))).toMatchObject({ result: "ok", rev: 2 });
    expect((await nuevo.apply(session, late)).result).toBe("conflict");
    expect(await text(session)).toBe("");
  });

  it("límite: una cola de la app actual, sin revisión, solo compara el texto", async () => {
    const { session } = await nuevo.workout();
    const late = notes(session, "B", "");
    await nuevo.apply(session, notes(session, "C", ""));
    await nuevo.apply(session, notes(session, "", "C"));
    expect((await nuevo.apply(session, late)).result).toBe("ok");
  });

  it("no reordena sin haber visto un ejercicio añadido en otro sitio", async () => {
    const { session, item } = await nuevo.workout();
    const other = nuevo.newExercise();
    await nuevo.apply(session, other);
    const order: Change = {
      kind: "order",
      id: session,
      op: randomUUID(),
      data: { ids: [item], previous: [item], rev: 0 },
    };
    expect((await nuevo.apply(session, order)).result).toBe("conflict");
  });

  it("no conserva en el orden un ejercicio que ya se quitó", async () => {
    const { session, item } = await nuevo.workout();
    const order: Change = {
      kind: "order",
      id: session,
      op: randomUUID(),
      data: { ids: [randomUUID(), item], previous: [item], rev: 0 },
    };
    expect((await nuevo.apply(session, order)).result).toBe("conflict");
    const ok = { ...order, op: randomUUID(), data: { ids: [item], previous: [item], rev: 0 } };
    expect((await nuevo.apply(session, ok)).result).toBe("ok");
  });

  it("no acepta un orden con un ejercicio repetido", async () => {
    const { session, item } = await nuevo.workout();
    const other = nuevo.newExercise();
    await nuevo.apply(session, other);
    const order: Change = {
      kind: "order",
      id: session,
      op: randomUUID(),
      data: { ids: [other.id, item, item], previous: [item, other.id], rev: 0 },
    };
    expect((await nuevo.apply(session, order)).result).toBe("conflict");
  });

  it("restaurar desde el panel una serie borrada sigue siendo posible", async () => {
    const { session, item } = await nuevo.workout();
    const alta: Change = { kind: "set", id: randomUUID(), op: randomUUID(), data: setData(item, 8) };
    await nuevo.apply(session, alta);
    const [row] = await nuevo.rows<{ j: unknown }>(
      "select to_jsonb(s) as j from workout_sets s where id = $1",
      [alta.id],
    );
    await nuevo.apply(session, { kind: "set_delete", id: alta.id, op: randomUUID(), base: 1 });
    await nuevo.db.query(
      "insert into workout_sets select * from jsonb_populate_record(null::workout_sets, $1::jsonb)",
      [JSON.stringify(row.j)],
    );
    expect(await reps(nuevo, alta.id)()).toBe(8);
  });

  it("un borrado hecho sin pasar por la función también queda anotado", async () => {
    const { session, item } = await nuevo.workout();
    const alta: Change = { kind: "set", id: randomUUID(), op: randomUUID(), data: setData(item, 8) };
    await nuevo.apply(session, alta);
    await nuevo.as(B, () => nuevo.db.query("delete from workout_sets where id = $1", [alta.id]));
    expect((await nuevo.apply(session, { ...alta, op: randomUUID() })).reason).toBe("deleted");
  });

  it("la copia de seguridad puede restaurar el registro por su identificador", async () => {
    await expect(
      nuevo.db.query(
        "insert into workout_ops select * from workout_ops on conflict (id) do nothing",
      ),
    ).resolves.toBeDefined();
  });
});

describe("eliminar una cuenta", () => {
  it("con entrenamientos y registro, los disparadores no lo impiden", async () => {
    const extra = database(true);
    await extra.start();
    const { session, item } = await extra.workout(A);
    await extra.apply(session, { kind: "set", id: randomUUID(), op: randomUUID(), data: setData(item, 8) }, A);
    await extra.db.query("delete from auth.users where id = $1", [A]);
    expect(await extra.rows("select 1 from workout_ops where user_id = $1", [A])).toHaveLength(0);
    expect(await extra.rows("select 1 from workout_sets where user_id = $1", [A])).toHaveLength(0);
    await extra.stop();
  }, 120_000);
});

describe("vuelta atrás", () => {
  it("devuelve la función idéntica a la de producción sin tocar los datos", async () => {
    const extra = database(true);
    await extra.start();
    const { session, item } = await extra.workout();
    const id = randomUUID();
    await extra.apply(session, { kind: "set", id, op: randomUUID(), data: setData(item, 8) });
    const before = (
      await extra.rows<{ n: string }>("select notes as n from workout_sessions where id = $1", [session])
    )[0].n;
    const late: Change = {
      kind: "notes",
      id: session,
      op: randomUUID(),
      data: { notes: "atrasada", previous: before, rev: 0 },
    };
    await extra.db.exec(readSql("../../docs/propuesta-migracion/vuelta-atras.sql"));
    // Mientras está desactivado, se crea y se borra una serie.
    const gone = { kind: "set", id: randomUUID(), op: randomUUID(), data: setData(item, 7) };
    await extra.apply(session, gone);
    await extra.apply(session, { kind: "set_delete", id: gone.id, op: randomUUID(), base: 1 });
    // Su alta atrasada llega con la migración desactivada: no la recrea.
    await expect(extra.apply(session, gone)).rejects.toThrow(/row_deleted/);
    const [{ src }] = await extra.rows<{ src: string }>(
      `select p.prosrc as src from pg_proc p join pg_namespace n on n.oid = p.pronamespace
       where n.nspname = 'public' and p.proname = 'apply_workout_change'`,
    );
    expect(createHash("md5").update(src.replaceAll("\r", "")).digest("hex")).toBe(PRODUCTION_MD5);
    expect(await reps(extra, id)()).toBe(8);
    expect(
      (await extra.apply(session, { kind: "set", id, op: randomUUID(), base: 1, data: setData(item, 9) }))
        .result,
    ).toBe("ok");
    expect(await extra.rows("select 1 from workout_ops")).not.toHaveLength(0);
    // Volver a aplicarla tal cual, con la tabla ya creada.
    await extra.db.exec(readSql("../../docs/propuesta-migracion/guardado.sql"));
    const again = { kind: "set", id, op: randomUUID(), base: 2, data: setData(item, 10) };
    expect((await extra.apply(session, again)).result).toBe("ok");
    expect((await extra.apply(session, again)).replayed).toBe(true);
    // La petición original de la serie borrada llega ahora: no la recrea.
    expect((await extra.apply(session, gone)).reason).toBe("deleted");
    expect((await extra.apply(session, late)).result).toBe("conflict");
    await extra.stop();
  }, 120_000);
});
