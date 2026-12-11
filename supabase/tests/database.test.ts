import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const here = (path: string) => fileURLToPath(new URL(path, import.meta.url));
const readSql = (path: string) => readFileSync(here(path), "utf8");

const A = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const B = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const GLOBAL_EXERCISE = "00000000-0000-4000-8000-000000000001";

// Identificadores fijos de los datos de prueba de cada usuario.
function ids(prefix: "a" | "b") {
  const id = (n: number) => `${prefix.repeat(8)}-0000-4000-8000-${String(n).padStart(12, "0")}`;
  return {
    custom: id(1),
    favorite: id(2),
    routine: id(3),
    day: id(4),
    routineExercise: id(5),
    customRoutineExercise: id(6),
    session: id(7),
  };
}
const a = ids("a");
const b = ids("b");

const OWNED_TABLES = [
  "custom_exercises",
  "exercise_favorites",
  "exercise_setups",
  "routines",
  "routine_days",
  "routine_exercises",
  "workout_sessions",
  "session_exercises",
  "workout_sets",
] as const;
const ALL_TABLES = ["profiles", "exercises", ...OWNED_TABLES] as const;

let db: PGlite;

async function asRole<T>(role: "anon" | "authenticated", userId: string, run: () => Promise<T>) {
  await db.query("select set_config('request.jwt.claim.sub', $1, false)", [userId]);
  await db.exec(`set role ${role}`);
  try {
    return await run();
  } finally {
    await db.exec("reset role");
    await db.query("select set_config('request.jwt.claim.sub', '', false)");
  }
}
const asUser = <T>(userId: string, run: () => Promise<T>) => asRole("authenticated", userId, run);
const asAnon = <T>(run: () => Promise<T>) => asRole("anon", "", run);

const rows = async <T = Record<string, unknown>>(sql: string, params: unknown[] = []) =>
  (await db.query<T>(sql, params)).rows;
const count = async (sql: string, params: unknown[] = []) => (await rows(sql, params)).length;

async function seedUser(userId: string, key: ReturnType<typeof ids>, email: string) {
  await db.query("insert into auth.users (id, email) values ($1, $2)", [userId, email]);
  await asUser(userId, async () => {
    await db.query(
      `insert into custom_exercises (id, user_id, name, primary_muscle, equipment)
       values ($1, $2, 'Mi ejercicio', 'back', 'cable')`,
      [key.custom, userId],
    );
    await db.query(
      "insert into exercise_favorites (id, user_id, custom_exercise_id) values ($1, $2, $3)",
      [key.favorite, userId, key.custom],
    );
    await db.query(
      "insert into exercise_setups (user_id, custom_exercise_id, setup) values ($1, $2, 'Polea 8')",
      [userId, key.custom],
    );
    await db.query("insert into routines (id, user_id, name) values ($1, $2, 'Torso')", [
      key.routine,
      userId,
    ]);
    await db.query(
      "insert into routine_days (id, user_id, routine_id, name, position) values ($1, $2, $3, 'Lunes', 0)",
      [key.day, userId, key.routine],
    );
    await db.query(
      `insert into routine_exercises (id, user_id, routine_day_id, exercise_id, position,
         target_sets, target_reps_min, target_reps_max, target_weight_kg, target_rir, rest_seconds)
       values ($1, $2, $3, $4, 0, 3, 8, 12, 60, 2, 120)`,
      [key.routineExercise, userId, key.day, GLOBAL_EXERCISE],
    );
    await db.query(
      `insert into routine_exercises (id, user_id, routine_day_id, custom_exercise_id, position,
         target_sets, target_reps_min, target_reps_max)
       values ($1, $2, $3, $4, 1, 2, 10, 15)`,
      [key.customRoutineExercise, userId, key.day, key.custom],
    );
    await db.query("select start_workout($1, $2)", [key.session, key.day]);
  });
}

beforeAll(async () => {
  db = new PGlite();
  await db.exec(readSql("./supabase-stub.sql"));
  for (const file of readdirSync(here("../migrations")).sort()) {
    await db.exec(readSql(`../migrations/${file}`));
  }
  await db.query(
    `insert into exercises (id, slug, name, primary_muscle, secondary_muscles, equipment)
     values ($1, 'prueba-press', 'Press de banca', 'chest', '{triceps}', 'barbell')`,
    [GLOBAL_EXERCISE],
  );
  await seedUser(A, a, "a@example.test");
  await seedUser(B, b, "b@example.test");
});

afterAll(async () => {
  await db.close();
});

describe("configuración de seguridad", () => {
  it("tiene RLS activado en todas las tablas públicas", async () => {
    const unprotected = await rows(
      `select relname from pg_class
       where relnamespace = 'public'::regnamespace and relkind = 'r' and not relrowsecurity`,
    );
    expect(unprotected).toEqual([]);
  });

  it("crea el perfil automáticamente", async () => {
    expect(await count("select 1 from profiles where id in ($1, $2)", [A, B])).toBe(2);
  });

  it("solo dos funciones privadas usan SECURITY DEFINER, y fijan search_path", async () => {
    const definers = await rows<{ name: string; proconfig: string[] }>(
      `select pronamespace::regnamespace || '.' || proname as name, proconfig from pg_proc
       where prosecdef and pronamespace in ('public'::regnamespace, 'private'::regnamespace)
       order by 1`,
    );
    expect(definers.map((f) => f.name)).toEqual([
      "private.delete_account",
      "private.handle_new_user",
    ]);
    for (const f of definers) expect(f.proconfig).toContain('search_path=""');
  });
});

describe("usuario anónimo", () => {
  it.each(ALL_TABLES)("no puede leer ni borrar %s", async (table) => {
    await asAnon(async () => {
      await expect(db.query(`select * from ${table}`)).rejects.toThrow(/permission denied/);
      await expect(db.query(`delete from ${table}`)).rejects.toThrow(/permission denied/);
    });
  });

  it("no puede ejecutar start_workout", async () => {
    await asAnon(async () => {
      await expect(db.query("select start_workout($1, $2)", [a.session, a.day])).rejects.toThrow(
        /permission denied/,
      );
    });
  });
});

describe("aislamiento entre usuarios A y B", () => {
  it.each(OWNED_TABLES)("A solo ve sus filas en %s", async (table) => {
    await asUser(A, async () => {
      const seen = await rows<{ user_id: string }>(`select user_id from ${table}`);
      expect(seen.length).toBeGreaterThan(0);
      expect(seen.every((row) => row.user_id === A)).toBe(true);
    });
  });

  it("A solo ve su perfil", async () => {
    await asUser(A, async () => {
      expect(await rows("select id from profiles")).toEqual([{ id: A }]);
    });
  });

  it.each(OWNED_TABLES.filter((t) => t !== "exercise_favorites"))(
    "A no puede modificar filas de B en %s",
    async (table) => {
      await asUser(A, async () => {
        expect(
          await count(`update ${table} set user_id = user_id where user_id = $1 returning 1`, [B]),
        ).toBe(0);
      });
    },
  );

  it.each(OWNED_TABLES)("A no puede borrar filas de B en %s", async (table) => {
    await asUser(A, async () => {
      expect(await count(`delete from ${table} where user_id = $1 returning 1`, [B])).toBe(0);
    });
    expect(await count(`select 1 from ${table} where user_id = $1`, [B])).toBeGreaterThan(0);
  });

  it.each(OWNED_TABLES.filter((t) => t !== "exercise_favorites"))(
    "A no puede regalar sus filas de %s a B",
    async (table) => {
      await asUser(A, async () => {
        await expect(db.query(`update ${table} set user_id = $1`, [B])).rejects.toThrow(
          /row-level security/,
        );
      });
    },
  );

  it("A no puede insertar filas a nombre de B", async () => {
    await asUser(A, async () => {
      await expect(
        db.query("insert into routines (user_id, name) values ($1, 'Intrusa')", [B]),
      ).rejects.toThrow(/row-level security/);
      await expect(
        db.query("insert into exercise_favorites (user_id, exercise_id) values ($1, $2)", [
          B,
          GLOBAL_EXERCISE,
        ]),
      ).rejects.toThrow(/row-level security/);
    });
  });

  it("A no puede modificar el perfil de B", async () => {
    await asUser(A, async () => {
      expect(
        await count("update profiles set display_name = 'x' where id = $1 returning 1", [B]),
      ).toBe(0);
    });
  });

  it("A no puede iniciar un entrenamiento desde una rutina de B", async () => {
    await asUser(A, async () => {
      await expect(
        db.query("select start_workout(gen_random_uuid(), $1)", [b.day]),
      ).rejects.toThrow(/routine_day_not_found/);
    });
  });
});

describe("padres ajenos con user_id propio", () => {
  const cases: [string, string, unknown[]][] = [
    [
      "día en rutina de B",
      "insert into routine_days (user_id, routine_id, name, position) values ($1, $2, 'x', 5)",
      [A, b.routine],
    ],
    [
      "ejercicio en día de B",
      `insert into routine_exercises (user_id, routine_day_id, exercise_id, position,
         target_sets, target_reps_min, target_reps_max) values ($1, $2, $3, 5, 1, 1, 1)`,
      [A, b.day, GLOBAL_EXERCISE],
    ],
    [
      "ejercicio personalizado de B en rutina propia",
      `insert into routine_exercises (user_id, routine_day_id, custom_exercise_id, position,
         target_sets, target_reps_min, target_reps_max) values ($1, $2, $3, 5, 1, 1, 1)`,
      [A, a.day, b.custom],
    ],
    [
      "favorito de un ejercicio personalizado de B",
      "insert into exercise_favorites (user_id, custom_exercise_id) values ($1, $2)",
      [A, b.custom],
    ],
    [
      "ajuste de un ejercicio personalizado de B",
      "insert into exercise_setups (user_id, custom_exercise_id, setup) values ($1, $2, 'x')",
      [A, b.custom],
    ],
    [
      "sesión sobre rutina de B",
      `insert into workout_sessions (user_id, routine_id, name, status, ended_at)
       values ($1, $2, 'x', 'completed', now())`,
      [A, b.routine],
    ],
    [
      "ejercicio en sesión de B",
      `insert into session_exercises (user_id, session_id, exercise_id, position, exercise_name,
         primary_muscle, equipment, load_type)
       values ($1, $2, $3, 5, 'x', 'chest', 'barbell', 'external')`,
      [A, b.session, GLOBAL_EXERCISE],
    ],
  ];

  it.each(cases)("rechaza: %s", async (_label, sql, params) => {
    await asUser(A, async () => {
      await expect(db.query(sql, params)).rejects.toThrow(/foreign key/);
    });
  });

  it("rechaza: serie en ejercicio de sesión de B", async () => {
    const [target] = await rows<{ id: string }>(
      "select id from session_exercises where user_id = $1 limit 1",
      [B],
    );
    await asUser(A, async () => {
      await expect(
        db.query(
          "insert into workout_sets (user_id, session_exercise_id, position) values ($1, $2, 50)",
          [A, target.id],
        ),
      ).rejects.toThrow(/foreign key/);
    });
  });
});

describe("ajustes de cada máquina", () => {
  const save = "insert into exercise_setups (user_id, exercise_id, setup) values ($1, $2, $3)";

  it("no acepta uno vacío ni uno de más de 60 letras", async () => {
    await asUser(A, async () => {
      await expect(db.query(save, [A, GLOBAL_EXERCISE, "   "])).rejects.toThrow(/check constraint/);
      await expect(db.query(save, [A, GLOBAL_EXERCISE, "x".repeat(61)])).rejects.toThrow(
        /check constraint/,
      );
    });
  });

  it("guarda uno por ejercicio: volver a guardar lo cambia", async () => {
    const upsert = `${save} on conflict (user_id, exercise_id) do update set setup = excluded.setup`;
    await asUser(A, async () => {
      await db.query(upsert, [A, GLOBAL_EXERCISE, "Asiento 4"]);
      await db.query(upsert, [A, GLOBAL_EXERCISE, "Asiento 5"]);
      expect(await rows("select setup from exercise_setups where exercise_id = $1", [GLOBAL_EXERCISE]))
        .toEqual([{ setup: "Asiento 5" }]);
    });
  });
});

describe("biblioteca común y privilegios", () => {
  it("un usuario puede leer la biblioteca", async () => {
    await asUser(A, async () => {
      expect(await count("select 1 from exercises")).toBeGreaterThan(80);
    });
  });

  it.each([
    "insert into exercises (slug, name, primary_muscle, equipment) values ('x', 'x', 'abs', 'other')",
    "update exercises set name = 'hackeado'",
    "delete from exercises",
    "truncate routines",
    "insert into profiles (id) values (gen_random_uuid())",
    "delete from profiles",
    "update profiles set id = gen_random_uuid()",
    "select private.set_updated_at()",
    "select * from auth.users",
  ])("deniega: %s", async (sql) => {
    await asUser(A, async () => {
      await expect(db.query(sql)).rejects.toThrow(/permission denied/);
    });
  });

  it("permite editar el nombre y la unidad del propio perfil", async () => {
    await asUser(A, async () => {
      expect(
        await count("update profiles set display_name = 'Ana', weight_unit = 'lb' returning 1"),
      ).toBe(1);
    });
  });
});

describe("reglas de datos", () => {
  it("exige exactamente un tipo de ejercicio", async () => {
    await asUser(A, async () => {
      await expect(
        db.query(
          "insert into exercise_favorites (user_id, exercise_id, custom_exercise_id) values ($1, $2, $3)",
          [A, GLOBAL_EXERCISE, a.custom],
        ),
      ).rejects.toThrow(/check constraint/);
      await expect(
        db.query("insert into exercise_favorites (user_id) values ($1)", [A]),
      ).rejects.toThrow(/check constraint/);
    });
  });

  it("permite una sola sesión abierta por usuario", async () => {
    await asUser(A, async () => {
      await expect(
        db.query("insert into workout_sessions (user_id, name) values ($1, 'Otra')", [A]),
      ).rejects.toThrow(/workout_sessions_one_open_idx/);
    });
  });

  it.each([
    "update workout_sets set is_completed = true",
    "update workout_sets set weight_kg = -1",
    "update workout_sets set reps = 5000",
    "update workout_sets set rpe = 11",
    "update workout_sessions set status = 'completed'",
    "update workout_sessions set ended_at = started_at - interval '1 hour', status = 'completed'",
  ])("rechaza datos incoherentes: %s", async (sql) => {
    await asUser(A, async () => {
      await expect(db.query(sql)).rejects.toThrow(/check constraint/);
    });
  });

  it("rechaza posiciones repetidas", async () => {
    await asUser(A, async () => {
      await expect(
        db.query("update routine_exercises set position = 0 where routine_day_id = $1", [a.day]),
      ).rejects.toThrow(/duplicate key/);
    });
  });

  it("permite intercambiar posiciones de forma atómica", async () => {
    await asUser(A, async () => {
      await db.query(
        "update routine_exercises set position = 1 - position where routine_day_id = $1",
        [a.day],
      );
      await db.query(
        "update routine_exercises set position = 1 - position where routine_day_id = $1",
        [a.day],
      );
    });
  });

  it("incrementa la versión y detecta una escritura obsoleta", async () => {
    await asUser(A, async () => {
      const [set] = await rows<{ id: string; version: number }>(
        "select id, version from workout_sets limit 1",
      );
      const update = "update workout_sets set reps = $1 where id = $2 and version = $3 returning version";
      expect(await rows(update, [8, set.id, set.version])).toEqual([{ version: set.version + 1 }]);
      expect(await rows(update, [9, set.id, set.version])).toEqual([]);
    });
  });
});

describe("sesiones e historial", () => {
  const snapshot = () =>
    rows(
      `select exercise_name, primary_muscle, target_sets, target_reps_min, target_rir::float,
              rest_seconds from session_exercises where session_id = $1 order by position`,
      [a.session],
    );

  it("copia ejercicios, objetivos y series al iniciar", async () => {
    expect(await snapshot()).toEqual([
      {
        exercise_name: "Press de banca",
        primary_muscle: "chest",
        target_sets: 3,
        target_reps_min: 8,
        target_rir: 2,
        rest_seconds: 120,
      },
      {
        exercise_name: "Mi ejercicio",
        primary_muscle: "back",
        target_sets: 2,
        target_reps_min: 10,
        target_rir: null,
        rest_seconds: 90,
      },
    ]);
    expect(
      await count(
        `select 1 from workout_sets s join session_exercises e on e.id = s.session_exercise_id
         where e.session_id = $1`,
        [a.session],
      ),
    ).toBe(5);
  });

  it("repetir start_workout con el mismo id no duplica", async () => {
    await asUser(A, async () => {
      await db.query("select start_workout($1, $2)", [a.session, a.day]);
    });
    expect(await count("select 1 from session_exercises where session_id = $1", [a.session])).toBe(2);
  });

  it("no permite borrar un ejercicio personalizado en uso, pero sí archivarlo", async () => {
    await asUser(A, async () => {
      await expect(
        db.query("delete from custom_exercises where id = $1", [a.custom]),
      ).rejects.toThrow(/foreign key/);
      await db.query("update custom_exercises set is_archived = true where id = $1", [a.custom]);
    });
  });

  it("conserva el historial al editar y borrar la rutina", async () => {
    const before = await snapshot();
    await asUser(A, async () => {
      await db.query("update custom_exercises set name = 'Renombrado' where id = $1", [a.custom]);
      await db.query("update routine_exercises set target_sets = 10 where user_id = $1", [A]);
      await db.query("delete from routines where id = $1", [a.routine]);
    });
    expect(await snapshot()).toEqual(before);
    expect(await rows("select routine_id, user_id from workout_sessions where id = $1", [a.session]))
      .toEqual([{ routine_id: null, user_id: A }]);
  });
});

describe("funciones de rutinas", () => {
  const order = () =>
    rows<{ id: string }>(
      "select id from routine_exercises where routine_day_id = $1 order by position",
      [b.day],
    ).then((list) => list.map((row) => row.id));
  const reorder = (ids: string[]) =>
    db.query("select reorder_routine_exercises($1, $2::uuid[])", [b.day, ids]);

  it("reordena los ejercicios de un día", async () => {
    await asUser(B, async () => {
      await reorder([b.customRoutineExercise, b.routineExercise]);
    });
    expect(await order()).toEqual([b.customRoutineExercise, b.routineExercise]);
  });

  it("rechaza una lista incompleta o repetida sin cambiar nada", async () => {
    const before = await order();
    await asUser(B, async () => {
      await expect(reorder([b.routineExercise])).rejects.toThrow(/order_mismatch/);
      await expect(reorder([b.routineExercise, b.routineExercise])).rejects.toThrow(/order_mismatch/);
    });
    expect(await order()).toEqual(before);
  });

  it("no deja reordenar ni duplicar rutinas ajenas", async () => {
    await asUser(A, async () => {
      await expect(reorder([b.routineExercise, b.customRoutineExercise])).rejects.toThrow(
        /order_mismatch/,
      );
      await expect(
        db.query("select reorder_routine_days($1, $2::uuid[])", [b.routine, [b.day]]),
      ).rejects.toThrow(/order_mismatch/);
      await expect(
        db.query("select duplicate_routine($1, gen_random_uuid())", [b.routine]),
      ).rejects.toThrow(/routine_not_found/);
    });
  });

  it("sin sesión no se pueden ejecutar", async () => {
    await asAnon(async () => {
      await expect(
        db.query("select duplicate_routine($1, gen_random_uuid())", [b.routine]),
      ).rejects.toThrow(/permission denied/);
    });
  });

  it("duplica la rutina completa una sola vez", async () => {
    const copy = "bbbbbbbb-0000-4000-8000-000000000099";
    await asUser(B, async () => {
      await db.query("select duplicate_routine($1, $2)", [b.routine, copy]);
      await db.query("select duplicate_routine($1, $2)", [b.routine, copy]);
    });
    expect(await rows("select name, user_id from routines where id = $1", [copy])).toEqual([
      { name: "Torso (copia)", user_id: B },
    ]);
    expect(
      await count(
        `select 1 from routine_exercises e join routine_days d on d.id = e.routine_day_id
         where d.routine_id = $1`,
        [copy],
      ),
    ).toBe(2);
  });
});

describe("altas fiables de rutinas", () => {
  const routine = "bbbbbbbb-0000-4000-8000-000000000101";
  const day = "bbbbbbbb-0000-4000-8000-000000000102";
  const item = "bbbbbbbb-0000-4000-8000-000000000103";
  const create = () => db.query("select create_routine($1, 'Nueva')", [routine]);
  const addDay = (routineId: string, dayId: string) =>
    db.query("select add_routine_day($1, $2)", [routineId, dayId]);
  const addItem = (itemId: string, dayId: string, exercise = GLOBAL_EXERCISE, custom = false) =>
    db.query("select add_routine_exercise($1, $2, $3, $4)", [itemId, dayId, exercise, custom]);
  const days = () =>
    rows("select name, position from routine_days where routine_id = $1 order by position", [routine]);

  it("crea la rutina con su primer día una sola vez", async () => {
    await asUser(B, async () => {
      await create();
      await create();
    });
    expect(await days()).toEqual([{ name: "Día 1", position: 0 }]);
  });

  it("no deja una rutina a medias si el nombre no es válido", async () => {
    const id = "bbbbbbbb-0000-4000-8000-000000000199";
    await asUser(B, async () => {
      await expect(db.query("select create_routine($1, '   ')", [id])).rejects.toThrow(
        /check constraint/,
      );
    });
    expect(await count("select 1 from routines where id = $1", [id])).toBe(0);
  });

  it("repetir añadir día o ejercicio no duplica", async () => {
    await asUser(B, async () => {
      await addDay(routine, day);
      await addDay(routine, day);
      await addItem(item, day);
      await addItem(item, day);
    });
    expect(await days()).toEqual([
      { name: "Día 1", position: 0 },
      { name: "Día 2", position: 1 },
    ]);
    expect(await count("select 1 from routine_exercises where routine_day_id = $1", [day])).toBe(1);
  });

  it("un identificador ya usado para otra cosa es un error, no un éxito", async () => {
    await asUser(B, async () => {
      await expect(addDay(b.routine, day)).rejects.toThrow(/duplicate key/);
      await expect(addItem(item, day, b.custom, true)).rejects.toThrow(/duplicate key/);
    });
  });

  it("no permite usar rutinas, días ni ejercicios ajenos", async () => {
    await asUser(A, async () => {
      await expect(addDay(routine, "aaaaaaaa-0000-4000-8000-000000000104")).rejects.toThrow(
        /routine_not_found/,
      );
      await expect(addItem("aaaaaaaa-0000-4000-8000-000000000105", day)).rejects.toThrow(
        /day_not_found/,
      );
    });
    await asUser(B, async () => {
      await expect(
        addItem("bbbbbbbb-0000-4000-8000-000000000106", day, a.custom, true),
      ).rejects.toThrow(/foreign key/);
    });
  });

  it("sin sesión no se pueden ejecutar", async () => {
    await asAnon(async () => {
      await expect(create()).rejects.toThrow(/permission denied/);
      await expect(addDay(routine, day)).rejects.toThrow(/permission denied/);
      await expect(addItem(item, day)).rejects.toThrow(/permission denied/);
    });
  });

  it("un ejercicio archivado sigue en la rutina", async () => {
    await asUser(B, async () => {
      await db.query("update custom_exercises set is_archived = true where id = $1", [b.custom]);
    });
    await asUser(B, async () => {
      expect(
        await count(
          `select 1 from routine_exercises e join custom_exercises c on c.id = e.custom_exercise_id
           where e.routine_day_id = $1 and c.is_archived`,
          [b.day],
        ),
      ).toBe(1);
    });
  });
});

// Debe ser la última: borra la cuenta A.
describe("borrado de cuenta", () => {
  it("elimina todos los datos de A sin dejar huérfanos y no toca los de B", async () => {
    const totals = async (userId: string) => {
      const result: Record<string, number> = {};
      for (const table of OWNED_TABLES) {
        result[table] = await count(`select 1 from ${table} where user_id = $1`, [userId]);
      }
      return result;
    };
    const bBefore = await totals(B);

    await db.query("delete from auth.users where id = $1", [A]);

    expect(Object.values(await totals(A)).every((n) => n === 0)).toBe(true);
    expect(await count("select 1 from profiles where id = $1", [A])).toBe(0);
    expect(await totals(B)).toEqual(bBefore);
  });
});
