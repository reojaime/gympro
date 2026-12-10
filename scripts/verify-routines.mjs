// Prueba de rutinas y ejercicios contra el Supabase REAL con dos cuentas.
// Uso: npm run verify:routines -- correoA correoB   (pide las contraseñas)
// Puede ejecutarse con datos reales: solo modifica y borra, por id, lo que ella
// crea (con nombres "PRUEBA…") y comprueba que el resto no ha cambiado.
// No guarda ni muestra contraseñas ni tokens.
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

let failures = 0;
function check(label, ok, detail = "") {
  if (!ok) failures++;
  console.log(`${ok ? "OK   " : "FALLO"} ${label}${!ok && detail ? ` (${detail})` : ""}`);
}
const newClient = () =>
  createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
async function must(query) {
  const { data, error } = await query;
  if (error) throw new Error(error.message);
  return data;
}

async function signIn(name, { email, password }) {
  const db = newClient();
  const { data, error } = await db.auth.signInWithPassword({ email, password });
  if (error) {
    console.log(
      error.code === "invalid_credentials"
        ? `La contraseña de la cuenta ${name} no es correcta. Vuelve a ejecutar la prueba.`
        : `No se pudo entrar con la cuenta ${name} (${error.code}).`,
    );
    process.exit(1);
  }
  return { db, id: data.user.id };
}

const accounts = [];
for (const [index, name] of ["A", "B"].entries()) {
  const given = process.argv[2 + index];
  if (given) console.log(`Cuenta ${name}: ${given}`);
  const email = given ?? (await ask(`Correo de la cuenta ${name}: `));
  const password = await ask(`Contraseña de la cuenta ${name} (no se ve al escribir): `, true);
  accounts.push({ email, password });
}
rl.close();
console.log("");

const a = await signIn("A", accounts[0]);
const b = await signIn("B", accounts[1]);
// Segunda sesión independiente de A, como si fuera otro navegador.
const other = await signIn("A", accounts[0]);
for (const account of accounts) account.password = undefined;
if (a.id === b.id) throw new Error("Usa dos cuentas distintas.");

const routine = randomUUID();
const copy = randomUUID();
const custom = randomUUID();

/** Todo lo que no ha creado esta prueba, para comprobar que sigue igual. */
async function others(user) {
  const result = [];
  for (const table of ["routines", "routine_days", "routine_exercises", "custom_exercises", "exercise_favorites"]) {
    result.push(await must(user.db.from(table).select("*").order("id")));
  }
  const [routines, days, items, exercises, favorites] = result;
  const testRoutines = new Set([routine, copy]);
  const testDays = new Set(days.filter((d) => testRoutines.has(d.routine_id)).map((d) => d.id));
  return JSON.stringify([
    routines.filter((r) => !testRoutines.has(r.id)),
    days.filter((d) => !testDays.has(d.id)),
    items.filter((i) => !testDays.has(i.routine_day_id)),
    exercises.filter((e) => e.id !== custom),
    favorites.filter((f) => f.custom_exercise_id !== custom),
  ]);
}

const beforeA = await others(a);
const beforeB = await others(b);

const tree = (user, id) =>
  must(
    user.db
      .from("routines")
      .select("id, name, is_archived, routine_days(id, name, position, routine_exercises(id, position, custom_exercise_id))")
      .eq("id", id),
  );
const parallel = async (calls) => (await Promise.all(calls)).filter((call) => call.error);

try {
  await must(a.db.from("custom_exercises").insert({ id: custom, user_id: a.id, name: "PRUEBA ejercicio", primary_muscle: "back", equipment: "cable" }));

  let errors = await parallel(
    Array.from({ length: 5 }, () => a.db.rpc("create_routine", { p_id: routine, p_name: "PRUEBA rutina" })),
  );
  let [data] = await tree(a, routine);
  check("5 creaciones simultáneas: 1 rutina con 1 día", !errors.length && data.routine_days.length === 1, errors[0]?.error.message);
  const firstDay = data.routine_days[0].id;

  const newDays = Array.from({ length: 4 }, () => randomUUID());
  errors = await parallel(
    [...newDays, ...newDays].map((id) => a.db.rpc("add_routine_day", { p_routine_id: routine, p_day_id: id })),
  );
  [data] = await tree(a, routine);
  const positions = new Set(data.routine_days.map((d) => d.position));
  check("4 días a la vez (cada uno repetido): 5 días sin duplicados", !errors.length && data.routine_days.length === 5 && positions.size === 5, errors[0]?.error.message);

  const items = Array.from({ length: 4 }, () => randomUUID());
  errors = await parallel(
    [...items, ...items].map((id) =>
      a.db.rpc("add_routine_exercise", { p_item_id: id, p_day_id: firstDay, p_exercise_id: custom, p_custom: true }),
    ),
  );
  [data] = await tree(a, routine);
  const added = data.routine_days.find((d) => d.id === firstDay).routine_exercises;
  check("4 ejercicios a la vez (cada uno repetido): 4 sin duplicados", !errors.length && added.length === 4 && new Set(added.map((i) => i.position)).size === 4, errors[0]?.error.message);

  errors = await parallel([a.db.rpc("reorder_routine_exercises", { p_day_id: firstDay, p_ids: [...items].reverse() })]);
  check("Reordenar ejercicios", !errors.length, errors[0]?.error.message);
  const stale = await a.db.rpc("reorder_routine_exercises", { p_day_id: firstDay, p_ids: items.slice(1) });
  check("Reordenar con una lista desactualizada es rechazado", Boolean(stale.error));

  await must(a.db.from("custom_exercises").update({ is_archived: true }).eq("id", custom));
  [data] = await tree(a, routine);
  check("El ejercicio archivado sigue en la rutina", data.routine_days.find((d) => d.id === firstDay).routine_exercises.length === 4);
  await must(a.db.from("exercise_favorites").insert({ user_id: a.id, custom_exercise_id: custom }));

  await must(a.db.rpc("duplicate_routine", { p_routine_id: routine, p_new_id: copy }));
  const [copied] = await tree(a, copy);
  check("Duplicar copia los 5 días y los 4 ejercicios", copied.routine_days.length === 5 && copied.routine_days.flatMap((d) => d.routine_exercises).length === 4);

  const [seen] = await tree(other, routine);
  const favorite = await must(other.db.from("exercise_favorites").select("id").eq("custom_exercise_id", custom));
  check("Otra sesión de A ve la rutina y el favorito", seen?.routine_days.length === 5 && favorite.length === 1);

  // B contra A en las operaciones nuevas.
  const leaks = [];
  if ((await tree(b, routine)).length) leaks.push("ve la rutina");
  if ((await must(b.db.from("custom_exercises").select("id").eq("id", custom))).length) leaks.push("ve el ejercicio");
  if ((await must(b.db.from("exercise_favorites").select("id").eq("custom_exercise_id", custom))).length) leaks.push("ve el favorito");
  const attempts = {
    "añade un día": b.db.rpc("add_routine_day", { p_routine_id: routine, p_day_id: randomUUID() }),
    "añade un ejercicio": b.db.rpc("add_routine_exercise", { p_item_id: randomUUID(), p_day_id: firstDay, p_exercise_id: custom, p_custom: true }),
    "reordena": b.db.rpc("reorder_routine_exercises", { p_day_id: firstDay, p_ids: items }),
    "duplica": b.db.rpc("duplicate_routine", { p_routine_id: routine, p_new_id: randomUUID() }),
    "usa su id": b.db.rpc("create_routine", { p_id: routine, p_name: "PRUEBA intrusa" }),
  };
  for (const [what, call] of Object.entries(attempts)) {
    if (!(await call).error) leaks.push(what);
  }
  const deleted = await b.db.from("routines").delete().eq("id", routine).select("id");
  if (deleted.data?.length) leaks.push("la borra");
  check("B no ve ni modifica lo de A", !leaks.length, leaks.join(", "));
} catch (error) {
  check("La prueba se completó", false, error.message);
} finally {
  const problems = [];
  for (const [table, ids] of [["routines", [routine, copy]], ["custom_exercises", [custom]]]) {
    const { error } = await a.db.from(table).delete().in("id", ids);
    if (error) problems.push(error.message);
    const left = await a.db.from(table).select("id").in("id", ids);
    if (left.error || left.data.length) problems.push(`quedan filas en ${table}`);
  }
  check("Datos de prueba eliminados", !problems.length, problems.join(", "));
  check("Los datos que ya tenías no han cambiado", (await others(a)) === beforeA && (await others(b)) === beforeB);
  for (const user of [a, b, other]) await user.db.auth.signOut({ scope: "local" });
}

console.log(failures ? `\n${failures} comprobaciones fallaron.` : "\nTodas las comprobaciones pasaron.");
process.exitCode = failures ? 1 : 0;
