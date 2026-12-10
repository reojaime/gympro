// Peticiones SIMULTÁNEAS contra el Supabase REAL sobre un entrenamiento de prueba.
// Uso: npm run verify:concurrency -- correo   (pide la contraseña)
// Crea un entrenamiento libre y al terminar lo borra. No toca rutinas ni otros
// entrenamientos. No guarda ni muestra contraseñas ni tokens.
import { randomUUID } from "node:crypto";
import { createInterface } from "node:readline";
import { Writable } from "node:stream";
import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
if (!url || !key) throw new Error("Falta .env.local");

let hidden = false;
const output = new Writable({
  write(chunk, _encoding, done) {
    if (!hidden) process.stdout.write(chunk);
    done();
  },
});
const rl = createInterface({ input: process.stdin, output, terminal: true });
const ask = (question, secret = false) =>
  new Promise((resolve) => {
    rl.question(question, (answer) => {
      hidden = false;
      if (secret) process.stdout.write("\n");
      resolve(secret ? answer : answer.trim());
    });
    hidden = secret;
  });

const email = process.argv[2] ?? (await ask("Correo: "));
const password = await ask("Contraseña (no se ve al escribir): ", true);
rl.close();

const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
const { error: loginError } = await db.auth.signInWithPassword({ email, password });
if (loginError) {
  console.log(`No se pudo entrar (${loginError.code}).`);
  process.exit(1);
}

let failures = 0;
function check(label, ok, detail) {
  if (!ok) failures++;
  console.log(`${ok ? "OK   " : "FALLO"} ${label}${ok ? "" : ` → ${JSON.stringify(detail)}`}`);
}
async function must(query) {
  const { data, error } = await query;
  if (error) throw new Error(error.message);
  return data;
}

const session = randomUUID();
/** Devuelve "ok", "conflict:motivo" o "error:mensaje". */
async function apply(change) {
  const { data, error } = await db.rpc("apply_workout_change", {
    p_session_id: session,
    p_change: { op: randomUUID(), base: 0, prior: [], ...change },
  });
  if (error) return { text: `error:${error.message}` };
  return {
    text: data.result === "ok" ? "ok" : `conflict:${data.reason}`,
    version: data.version,
  };
}
const count = (results, text) => results.filter((r) => r.text === text).length;

const open = await must(
  db.from("workout_sessions").select("id").in("status", ["active", "paused"]),
);
if (open.length) {
  console.log("Tienes un entrenamiento abierto. Termínalo o cancélalo y vuelve a probar.");
  process.exit(1);
}
const routinesBefore = JSON.stringify(
  await must(db.from("routines").select("id, updated_at").order("id")),
);

try {
  await must(db.rpc("start_workout", { p_session_id: session, p_routine_day_id: null }));
  const [exercise] = await must(
    db.from("exercises").select("id").eq("load_type", "external").limit(1),
  );
  const items = [randomUUID(), randomUUID(), randomUUID()];
  for (const id of items) {
    const added = await apply({ kind: "exercise", id, data: { exercise_id: exercise.id } });
    if (added.text !== "ok") throw new Error(added.text);
  }
  const set = randomUUID();
  const values = (weight, reps = 8) => ({
    session_exercise_id: items[0],
    weight_kg: weight,
    reps,
    is_completed: true,
    completed_at: new Date().toISOString(),
  });
  const created = await apply({ kind: "set", id: set, data: values(40) });
  if (created.text !== "ok") throw new Error(created.text);
  let version = created.version;

  // 1. Diez dispositivos cambian la misma serie a la vez.
  let results = await Promise.all(
    Array.from({ length: 10 }, (_, i) =>
      apply({ kind: "set", id: set, base: version, data: values(41 + i) }),
    ),
  );
  check(
    "10 cambios simultáneos de una serie: se guarda 1 y 9 avisan",
    count(results, "ok") === 1 && count(results, "conflict:changed") === 9,
    results.map((r) => r.text),
  );
  version = results.find((r) => r.text === "ok").version;

  // 2. El mismo envío repetido a la vez (reintentos).
  const op = randomUUID();
  results = await Promise.all(
    Array.from({ length: 5 }, () =>
      apply({ kind: "set", id: set, op, base: version, data: values(60) }),
    ),
  );
  check(
    "5 reintentos simultáneos del mismo cambio: se aplica una sola vez",
    count(results, "ok") === 5 && new Set(results.map((r) => r.version)).size === 1,
    results,
  );
  version = results[0].version;

  // 3. Dos órdenes distintos a la vez, partiendo del mismo.
  const [a, b, c] = items;
  const move = (ids, extra = {}) =>
    apply({ kind: "order", id: session, data: { ids, previous: items }, ...extra });
  results = await Promise.all([move([b, a, c]), move([c, b, a])]);
  check(
    "dos reordenaciones simultáneas: gana una y la otra avisa",
    count(results, "ok") === 1 && count(results, "conflict:changed") === 1,
    results.map((r) => r.text),
  );

  // 4. El mismo orden reintentado a la vez.
  const current = (
    await must(
      db.from("session_exercises").select("id").eq("session_id", session).order("position"),
    )
  ).map((row) => row.id);
  const orderOp = randomUUID();
  results = await Promise.all(
    Array.from({ length: 3 }, () =>
      apply({
        kind: "order",
        id: session,
        op: orderOp,
        data: { ids: [...current].reverse(), previous: current },
      }),
    ),
  );
  check(
    "3 reintentos simultáneos de una reordenación: todos correctos",
    count(results, "ok") === 3,
    results.map((r) => r.text),
  );

  // 5. Uno borra el ejercicio mientras otro corrige su serie.
  const [{ version: itemVersion }] = await must(
    db.from("session_exercises").select("version").eq("id", a),
  );
  const [edit, remove] = await Promise.all([
    apply({ kind: "set", id: set, base: version, data: values(65) }),
    apply({
      kind: "exercise_delete",
      id: a,
      base: itemVersion,
      data: { known_versions: { [set]: version }, known_ops: [] },
    }),
  ]);
  check(
    "borrar y corregir a la vez: nunca se pierde la corrección sin avisar",
    (edit.text === "ok" && remove.text === "conflict:changed") ||
      (remove.text === "ok" && edit.text === "conflict:deleted"),
    [edit.text, remove.text],
  );

  // 6. Una serie hecha sin peso se rechaza.
  const bad = await apply({
    kind: "set",
    id: randomUUID(),
    data: { ...values(null), session_exercise_id: b },
  });
  check("una serie hecha sin peso se rechaza", bad.text === "error:weight_required", bad.text);

  // 7. Finalizar mientras llega un cambio.
  const late = randomUUID();
  const [saved, finished] = await Promise.all([
    apply({ kind: "set", id: late, data: { ...values(30), session_exercise_id: b } }),
    db.rpc("set_workout_status", { p_session_id: session, p_status: "completed" }),
  ]);
  const stored = await must(db.from("workout_sets").select("id").eq("id", late));
  check(
    "finalizar y guardar a la vez: o entra antes de cerrar o avisa",
    !finished.error &&
      ((saved.text === "ok" && stored.length === 1) ||
        (saved.text === "conflict:session_closed" && stored.length === 0)),
    [saved.text, finished.error?.message, stored.length],
  );
} finally {
  // Solo se borra el entrenamiento creado aquí, por su id.
  await db.rpc("set_workout_status", { p_session_id: session, p_status: "cancelled" });
  await db.from("workout_sessions").delete().eq("id", session);
  const left = await db.from("workout_sessions").select("id").eq("id", session);
  check("el entrenamiento de prueba se ha borrado", left.data?.length === 0, left.error?.message);
  const routinesAfter = JSON.stringify(
    await must(db.from("routines").select("id, updated_at").order("id")),
  );
  check("las rutinas no han cambiado", routinesAfter === routinesBefore, "distintas");
  await db.auth.signOut({ scope: "local" });
}

console.log(failures ? `\n${failures} comprobaciones han fallado.` : "\nTodo correcto.");
process.exitCode = failures ? 1 : 0;
