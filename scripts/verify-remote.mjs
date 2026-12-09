// Prueba contra el proyecto Supabase REAL (de pruebas) con dos cuentas.
// Uso: npm run verify:remote   (en una terminal; pide correos y contraseñas)
// Las contraseñas no se guardan ni se muestran. Crea datos temporales y los borra.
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
      resolve(answer.trim());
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

/** Detiene la prueba si falla un paso de preparación. */
async function must(query) {
  const { data, error } = await query;
  if (error) throw new Error(error.message);
  return data;
}

const accounts = [];
for (const name of ["A", "B"]) {
  const email = await ask(`Correo de la cuenta ${name}: `);
  const password = await ask(`Contraseña de la cuenta ${name} (no se ve al escribir): `, true);
  accounts.push({ name, email, password });
}
rl.close();
console.log("");

// 1. Registro público cerrado
const signup = await newClient().auth.signUp({
  email: `intruso-${randomUUID().slice(0, 8)}@example.com`,
  password: `${randomUUID()}Aa1!`,
});
check(
  "Un alta pública es rechazada",
  signup.error?.code === "signup_disabled",
  signup.error?.code ?? "EL ALTA FUE ACEPTADA: revisa Supabase",
);

// 2. Contraseña incorrecta
const wrong = await newClient().auth.signInWithPassword({
  email: accounts[0].email,
  password: randomUUID(),
});
check("Contraseña incorrecta rechazada", wrong.error?.code === "invalid_credentials", wrong.error?.code);

// 3. Inicio de sesión
for (const account of accounts) {
  account.db = newClient();
  const { data, error } = await account.db.auth.signInWithPassword({
    email: account.email,
    password: account.password,
  });
  check(`La cuenta ${account.name} inicia sesión`, !error, error?.code);
  if (error) process.exit(1);
  account.id = data.user.id;
}
const [a, b] = accounts;
if (a.id === b.id) {
  console.log("Las dos cuentas son la misma. Usa dos distintas.");
  process.exit(1);
}

// 4. Renovación de sesión
for (const account of accounts) {
  const before = (await account.db.auth.getSession()).data.session;
  const { data, error } = await account.db.auth.refreshSession();
  const renewed = !error && data.session?.refresh_token !== before.refresh_token;
  const query = await account.db.from("profiles").select("id");
  check(`La cuenta ${account.name} renueva la sesión y sigue operando`, renewed && !query.error, error?.code);
}

const TABLES = [
  "custom_exercises",
  "routines",
  "routine_days",
  "routine_exercises",
  "workout_sessions",
  "session_exercises",
  "workout_sets",
];

async function createData(account) {
  const ids = { custom: randomUUID(), routine: randomUUID(), day: randomUUID(), session: randomUUID() };
  account.ids = ids;
  const user_id = account.id;
  const db = account.db;
  await must(db.from("custom_exercises").insert({ id: ids.custom, user_id, name: "PRUEBA ejercicio", primary_muscle: "back", equipment: "cable" }));
  await must(db.from("exercise_favorites").insert({ user_id, custom_exercise_id: ids.custom }));
  await must(db.from("routines").insert({ id: ids.routine, user_id, name: "PRUEBA rutina" }));
  await must(db.from("routine_days").insert({ id: ids.day, user_id, routine_id: ids.routine, name: "PRUEBA día", position: 0 }));
  await must(db.from("routine_exercises").insert({ user_id, routine_day_id: ids.day, custom_exercise_id: ids.custom, position: 0, target_sets: 3, target_reps_min: 8, target_reps_max: 12 }));

  // Seis peticiones simultáneas con el mismo identificador.
  const calls = await Promise.all(
    Array.from({ length: 6 }, () =>
      db.rpc("start_workout", { p_session_id: ids.session, p_routine_day_id: ids.day }),
    ),
  );
  const errors = calls.filter((call) => call.error);
  check(`${account.name}: 6 inicios simultáneos sin errores`, errors.length === 0, `${errors.length} fallaron: ${errors[0]?.error.message}`);
  const sessions = await must(db.from("workout_sessions").select("id"));
  const exercises = await must(db.from("session_exercises").select("id").eq("session_id", ids.session));
  const sets = await must(db.from("workout_sets").select("id"));
  check(`${account.name}: sin duplicados (1 sesión, 1 ejercicio, 3 series)`,
    sessions.filter((s) => s.id === ids.session).length === 1 && exercises.length === 1 && sets.length === 3,
    `${exercises.length} ejercicios, ${sets.length} series`);
}

async function snapshot(account) {
  const result = {};
  for (const table of [...TABLES, "exercise_favorites"]) {
    result[table] = await must(account.db.from(table).select("*").eq("user_id", account.id).order("id"));
  }
  result.profiles = await must(account.db.from("profiles").select("*"));
  return JSON.stringify(result);
}

async function attack(attacker, victim) {
  const who = `${attacker.name} contra ${victim.name}`;
  const before = await snapshot(victim);
  const leaks = [];
  for (const table of [...TABLES, "exercise_favorites"]) {
    const read = await attacker.db.from(table).select("id").eq("user_id", victim.id);
    if (read.data?.length) leaks.push(`lee ${table}`);
    if (table !== "exercise_favorites") {
      const update = await attacker.db.from(table).update({ user_id: attacker.id }).eq("user_id", victim.id).select("id");
      if (update.data?.length) leaks.push(`modifica ${table}`);
    }
    const remove = await attacker.db.from(table).delete().eq("user_id", victim.id).select("id");
    if (remove.data?.length) leaks.push(`borra ${table}`);
  }
  const profile = await attacker.db.from("profiles").select("id").eq("id", victim.id);
  if (profile.data?.length) leaks.push("lee el perfil");
  const rename = await attacker.db.from("profiles").update({ display_name: "intruso" }).eq("id", victim.id).select("id");
  if (rename.data?.length) leaks.push("modifica el perfil");
  const impersonate = await attacker.db.from("routines").insert({ user_id: victim.id, name: "intrusa" });
  if (!impersonate.error) leaks.push("crea a nombre ajeno");
  const child = await attacker.db.from("routine_days").insert({ user_id: attacker.id, routine_id: victim.ids.routine, name: "intruso", position: 9 });
  if (!child.error) leaks.push("cuelga datos de un padre ajeno");
  const rpc = await attacker.db.rpc("start_workout", { p_session_id: randomUUID(), p_routine_day_id: victim.ids.day });
  if (!rpc.error) leaks.push("entrena con una rutina ajena");

  check(`${who}: no puede leer, modificar, borrar ni crear nada`, leaks.length === 0, leaks.join(", "));
  check(`${who}: los datos de ${victim.name} siguen intactos`, (await snapshot(victim)) === before);
}

/** Borra solo lo creado por esta prueba. */
async function cleanUp(account) {
  if (!account.ids) return;
  const { db, ids } = account;
  const results = [
    await db.from("workout_sessions").delete().eq("id", ids.session),
    await db.from("routines").delete().eq("id", ids.routine),
    await db.from("custom_exercises").delete().eq("id", ids.custom),
  ];
  check(`${account.name}: datos de prueba eliminados`, results.every((r) => !r.error));
}

try {
  for (const account of accounts) {
    const open = await must(account.db.from("workout_sessions").select("id").in("status", ["active", "paused"]));
    if (open.length) throw new Error(`La cuenta ${account.name} tiene un entrenamiento abierto.`);
  }
  await createData(a);
  await createData(b);
  await attack(a, b);
  await attack(b, a);

  const anon = newClient();
  const open = [];
  for (const table of [...TABLES, "exercise_favorites", "profiles", "exercises"]) {
    if (!(await anon.from(table).select("*").limit(1)).error) open.push(table);
  }
  check("Sin sesión no se puede leer ninguna tabla", open.length === 0, open.join(", "));
} catch (error) {
  check("La prueba se completó", false, error.message);
} finally {
  await cleanUp(a);
  await cleanUp(b);
  for (const account of accounts) await account.db.auth.signOut({ scope: "local" });
}

console.log(failures ? `\n${failures} comprobaciones fallaron.` : "\nTodas las comprobaciones pasaron.");
process.exitCode = failures ? 1 : 0;
