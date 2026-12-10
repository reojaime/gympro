// Prueba contra el proyecto Supabase REAL (de pruebas) con dos cuentas SIN datos.
// Uso: npm run verify:remote   (en una terminal; pide correos y contraseñas)
// Seguridad:
//  * Se detiene si alguna cuenta ya tiene rutinas, ejercicios o entrenamientos.
//  * Modificar y borrar solo apunta, por id, a filas creadas por esta prueba.
//  * Al terminar borra lo creado y comprueba que no queda nada.
//  * No guarda ni muestra contraseñas, correos ni tokens.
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

/** Detiene la prueba si falla un paso de preparación. */
async function must(query) {
  const { data, error } = await query;
  if (error) throw new Error(error.message);
  return data;
}

// Tablas con datos de usuario, de hijas a padres.
const TABLES = [
  "workout_sets",
  "session_exercises",
  "workout_sessions",
  "routine_exercises",
  "routine_days",
  "routines",
  "exercise_favorites",
  "custom_exercises",
];

const accounts = [];
for (const [index, name] of ["A", "B"].entries()) {
  // Los correos se pueden pasar como argumentos; las contraseñas, nunca.
  const given = process.argv[2 + index];
  if (given) console.log(`Cuenta ${name}: ${given}`);
  const email = given ?? (await ask(`Correo de la cuenta ${name}: `));
  const password = await ask(`Contraseña de la cuenta ${name} (no se ve al escribir): `, true);
  accounts.push({ name, email, password, rows: {} });
}
rl.close();
console.log("");
const [a, b] = accounts;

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
const wrong = await newClient().auth.signInWithPassword({ email: a.email, password: randomUUID() });
check("Contraseña incorrecta rechazada", wrong.error?.code === "invalid_credentials", wrong.error?.code);

// 3. Inicio de sesión
for (const account of accounts) {
  account.db = newClient();
  const { data, error } = await account.db.auth.signInWithPassword({
    email: account.email,
    password: account.password,
  });
  account.password = undefined;
  check(`La cuenta ${account.name} inicia sesión`, !error, error?.code);
  if (error) process.exit(1);
  account.id = data.user.id;
}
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

/** Inserta una fila de prueba y recuerda su id. */
async function add(account, table, values) {
  const id = randomUUID();
  (account.rows[table] ??= []).push(id);
  await must(account.db.from(table).insert({ id, user_id: account.id, ...values }));
  return id;
}

async function createData(account) {
  const custom = await add(account, "custom_exercises", { name: "PRUEBA ejercicio", primary_muscle: "back", equipment: "cable" });
  await add(account, "exercise_favorites", { custom_exercise_id: custom });
  const routine = await add(account, "routines", { name: "PRUEBA rutina" });
  const day = await add(account, "routine_days", { routine_id: routine, name: "PRUEBA día", position: 0 });
  await add(account, "routine_exercises", { routine_day_id: day, custom_exercise_id: custom, position: 0, target_sets: 3, target_reps_min: 8, target_reps_max: 12 });
  account.routine = routine;
  account.day = day;

  // Seis peticiones simultáneas con el mismo identificador.
  const session = randomUUID();
  account.rows.workout_sessions = [session];
  const calls = await Promise.all(
    Array.from({ length: 6 }, () =>
      account.db.rpc("start_workout", { p_session_id: session, p_routine_day_id: day }),
    ),
  );
  const errors = calls.filter((call) => call.error);
  check(`${account.name}: 6 inicios simultáneos sin errores`, errors.length === 0, `${errors.length} fallaron: ${errors[0]?.error.message}`);

  const sessions = await must(account.db.from("workout_sessions").select("id"));
  const exercises = await must(account.db.from("session_exercises").select("id"));
  const sets = await must(account.db.from("workout_sets").select("id"));
  account.rows.session_exercises = exercises.map((row) => row.id);
  account.rows.workout_sets = sets.map((row) => row.id);
  check(`${account.name}: sin duplicados (1 sesión, 1 ejercicio, 3 series)`,
    sessions.length === 1 && exercises.length === 1 && sets.length === 3,
    `${sessions.length} sesiones, ${exercises.length} ejercicios, ${sets.length} series`);
}

async function snapshot(account) {
  const result = {};
  for (const table of TABLES) {
    result[table] = await must(account.db.from(table).select("*").in("id", account.rows[table]).order("id"));
  }
  result.profile = await must(account.db.from("profiles").select("*"));
  return JSON.stringify(result);
}

async function attack(attacker, victim) {
  const who = `${attacker.name} contra ${victim.name}`;
  const before = await snapshot(victim);
  const leaks = [];

  for (const table of TABLES) {
    const ids = victim.rows[table];
    const read = await attacker.db.from(table).select("id").in("id", ids);
    if (read.data?.length) leaks.push(`lee ${table}`);
    if (table !== "exercise_favorites") {
      // Escribe el mismo valor: aunque lo permitiera, no cambiaría el dueño.
      const update = await attacker.db.from(table).update({ user_id: victim.id }).in("id", ids).select("id");
      if (update.data?.length) leaks.push(`modifica ${table}`);
    }
    const remove = await attacker.db.from(table).delete().in("id", ids).select("id");
    if (remove.data?.length) leaks.push(`borra ${table}`);
  }

  const profile = await attacker.db.from("profiles").select("id").eq("id", victim.id);
  if (profile.data?.length) leaks.push("lee el perfil");
  // El perfil es un dato real: se intenta escribir el nombre que ya tiene.
  const [{ display_name }] = await must(victim.db.from("profiles").select("display_name"));
  const rename = await attacker.db.from("profiles").update({ display_name }).eq("id", victim.id).select("id");
  if (rename.data?.length) leaks.push("modifica el perfil");

  // Si alguno de estos intentos funcionara, la fila queda anotada para borrarla.
  const foreign = randomUUID();
  (victim.rows.routines ??= []).push(foreign);
  const impersonate = await attacker.db.from("routines").insert({ id: foreign, user_id: victim.id, name: "PRUEBA intrusa" });
  if (!impersonate.error) leaks.push("crea a nombre ajeno");

  const orphan = randomUUID();
  attacker.rows.routine_days.push(orphan);
  const child = await attacker.db.from("routine_days").insert({ id: orphan, user_id: attacker.id, routine_id: victim.routine, name: "PRUEBA intruso", position: 9 });
  if (!child.error) leaks.push("cuelga datos de un padre ajeno");

  const stolen = randomUUID();
  attacker.rows.workout_sessions.push(stolen);
  const rpc = await attacker.db.rpc("start_workout", { p_session_id: stolen, p_routine_day_id: victim.day });
  if (!rpc.error) leaks.push("entrena con una rutina ajena");

  check(`${who}: no puede leer, modificar, borrar ni crear nada`, leaks.length === 0, leaks.join(", "));
  check(`${who}: los datos de ${victim.name} siguen intactos`, (await snapshot(victim)) === before);
}

async function checkAnonymous() {
  const anon = newClient();
  const open = [];
  for (const table of [...TABLES, "profiles", "exercises"]) {
    if (!(await anon.from(table).select("*").limit(1)).error) open.push(`lee ${table}`);
  }
  const id = randomUUID();
  a.rows.routines.push(id);
  if (!(await anon.from("routines").insert({ id, user_id: a.id, name: "PRUEBA anónima" })).error) {
    open.push("crea rutinas");
  }
  check("Sin sesión no se puede leer ni crear nada", open.length === 0, open.join(", "));
}

/** Borra solo lo creado por esta prueba y comprueba que no queda nada. */
async function cleanUp(account) {
  const problems = [];
  for (const table of ["workout_sessions", "routine_days", "routines", "custom_exercises"]) {
    if (!account.rows[table]?.length) continue;
    const { error } = await account.db.from(table).delete().in("id", account.rows[table]);
    if (error) problems.push(`${table}: ${error.message}`);
  }
  for (const table of TABLES) {
    const { data, error } = await account.db.from(table).select("id");
    if (error || data.length) problems.push(`quedan filas en ${table}`);
  }
  check(`${account.name}: datos de prueba eliminados (0 filas restantes)`, problems.length === 0, problems.join(", "));
}

let safeToClean = false;
try {
  for (const account of accounts) {
    for (const table of TABLES) {
      const rows = await must(account.db.from(table).select("id").limit(1));
      if (rows.length) {
        throw new Error(`La cuenta ${account.name} ya tiene datos en ${table}. Usa cuentas de prueba vacías.`);
      }
    }
  }
  safeToClean = true;
  await createData(a);
  await createData(b);
  await attack(a, b);
  await attack(b, a);
  await checkAnonymous();
} catch (error) {
  check("La prueba se completó", false, error.message);
} finally {
  if (safeToClean) {
    await cleanUp(a);
    await cleanUp(b);
  }
  for (const account of accounts) await account.db.auth.signOut({ scope: "local" });
}

console.log(failures ? `\n${failures} comprobaciones fallaron.` : "\nTodas las comprobaciones pasaron.");
process.exitCode = failures ? 1 : 0;
