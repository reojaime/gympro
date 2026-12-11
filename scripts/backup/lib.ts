// Copia de seguridad de GYMPRO: recoger los datos, cifrarlos y restaurarlos.
// Solo para herramientas locales del propietario; la aplicación no usa nada de esto.
import { createCipheriv, createDecipheriv, randomBytes, scryptSync } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { gunzipSync, gzipSync } from "node:zlib";
import { PGlite } from "@electric-sql/pglite";

/** En orden de restauración: cada tabla va después de las que necesita. */
export const TABLES = [
  "exercises",
  "profiles",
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

export type Table = (typeof TABLES)[number];
type Row = Record<string, unknown>;
export type Account = { id: string; email: string };

export type Backup = {
  format: "gympro-copia";
  version: 1;
  createdAt: string;
  accounts: Account[];
  tables: Record<Table, Row[]>;
};

/** De dónde se leen los datos. `page` devuelve las filas `from`..`to`, ordenadas por id. */
export type Source = {
  accounts: () => Promise<Account[]>;
  page: (table: Table, from: number, to: number) => Promise<Row[]>;
};

/** El servidor corta en 1000 filas por petición. */
const PAGE = 500;

/** Tablas cuya migración puede no estar aplicada todavía en el servidor. */
const MAY_BE_MISSING: Table[] = ["exercise_setups"];
/** «La tabla no existe», según la API de Supabase o según PostgreSQL. */
const NO_SUCH_TABLE = ["PGRST205", "42P01"];

export async function collect(source: Source, onMissing?: (table: Table) => void): Promise<Backup> {
  const accounts = await source.accounts();
  const tables = {} as Backup["tables"];
  for (const table of TABLES) {
    const rows: Row[] = [];
    for (let from = 0; ; from += PAGE) {
      let page: Row[];
      try {
        page = await source.page(table, from, from + PAGE - 1);
      } catch (error) {
        const { code = "" } = error as { code?: string };
        // Así se puede hacer una copia justo antes de aplicar la migración.
        if (!MAY_BE_MISSING.includes(table) || !NO_SUCH_TABLE.includes(code)) throw error;
        onMissing?.(table);
        break;
      }
      rows.push(...page);
      if (page.length < PAGE) break;
    }
    tables[table] = rows;
  }
  if (!accounts.length || !tables.exercises.length) {
    throw new Error("La copia saldría vacía: revisa la clave y vuelve a intentarlo.");
  }
  return { format: "gympro-copia", version: 1, createdAt: new Date().toISOString(), accounts, tables };
}

// ---------------------------------------------------------------- Cifrado
// Archivo: marca · sal (16) · iv (12) · sello (16) · datos comprimidos y cifrados.
const MAGIC = Buffer.from("GYMPRO1\n");

const keyFrom = (passphrase: string, salt: Buffer) =>
  scryptSync(passphrase.normalize("NFC"), salt, 32, { N: 2 ** 15, maxmem: 64 * 1024 * 1024 });

export function seal(backup: Backup, passphrase: string): Buffer {
  const salt = randomBytes(16);
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", keyFrom(passphrase, salt), iv);
  const data = Buffer.concat([cipher.update(gzipSync(JSON.stringify(backup))), cipher.final()]);
  return Buffer.concat([MAGIC, salt, iv, cipher.getAuthTag(), data]);
}

export function open(file: Buffer, passphrase: string): Backup {
  try {
    if (!file.subarray(0, MAGIC.length).equals(MAGIC)) throw new Error("marca");
    let at = MAGIC.length;
    const take = (length: number) => file.subarray(at, (at += length));
    const [salt, iv, tag] = [take(16), take(12), take(16)];
    const decipher = createDecipheriv("aes-256-gcm", keyFrom(passphrase, salt), iv);
    decipher.setAuthTag(tag);
    const data = Buffer.concat([decipher.update(file.subarray(at)), decipher.final()]);
    const backup = JSON.parse(gunzipSync(data).toString("utf8")) as Backup;
    // Una copia antigua no tiene las tablas que se añadieron después.
    for (const table of TABLES) backup.tables[table] ??= [];
    return backup;
  } catch {
    throw new Error("No se puede abrir la copia: la contraseña no es esa o el archivo está dañado.");
  }
}

// ---------------------------------------------------------------- Restauración

/** Texto entre marcas que no aparecen dentro: nada de la copia puede salirse. */
function quoted(text: string) {
  let tag: string;
  do tag = `$gp${randomBytes(6).toString("hex")}$`;
  while (text.includes(tag));
  return `${tag}${text}${tag}`;
}

/**
 * Una cuenta que se haya vuelto a crear tiene otro identificador. Se reconoce por su
 * correo y sus datos pasan al nuevo. Si no existe, se para todo.
 */
function accountsSql(accounts: Account[]) {
  const list = accounts
    .map((a) => `(${quoted(a.id)}::uuid, ${quoted(a.email)}::text)`)
    .join(", ");
  return `create or replace function pg_temp.gympro_ids(datos text) returns jsonb language plpgsql as $gympro$
declare
  v record;
  v_new uuid;
begin
  for v in select * from (values ${list}) as c(id, email) loop
    if not exists (select 1 from auth.users u where u.id = v.id) then
      select u.id into v_new from auth.users u where lower(u.email) = lower(v.email);
      if v_new is null then
        raise exception 'Falta la cuenta %: créala antes en Authentication > Users', v.email;
      end if;
      datos := replace(datos, v.id::text, v_new::text);
    end if;
  end loop;
  return datos::jsonb;
end;
$gympro$;`;
}

function dataSql(backup: Backup): string[] {
  const rowsOf = (table: Table) =>
    `jsonb_populate_recordset(null::public.${table}, pg_temp.gympro_ids(${quoted(JSON.stringify(backup.tables[table]))}))`;
  const sql = [accountsSql(backup.accounts)];

  // Un proyecto nuevo crea la biblioteca con otros identificadores: se sustituyen.
  if (backup.tables.exercises.length) {
    sql.push(
      `delete from public.exercises e using ${rowsOf("exercises")} c where e.slug = c.slug and e.id <> c.id;`,
    );
  }
  // Al crear una cuenta aparece un perfil vacío: se cambia por el de la copia.
  if (backup.tables.profiles.length) {
    sql.push(
      `delete from public.profiles p using ${rowsOf("profiles")} c where p.id = c.id and p.display_name = '' and p.updated_at = p.created_at;`,
    );
  }
  for (const table of TABLES) {
    if (!backup.tables[table].length) continue;
    // Los favoritos y los ajustes pueden haberse vuelto a guardar con otro id.
    const conflict = table === "exercise_favorites" || table === "exercise_setups" ? "" : "(id) ";
    sql.push(`insert into public.${table} select * from ${rowsOf(table)} on conflict ${conflict}do nothing;`);
  }
  return sql;
}

/**
 * SQL que recupera lo que falte, en una sola transacción. Lo que ya existe no se
 * toca. Las cuentas tienen que existir antes.
 */
export function restoreSql(backup: Backup): string {
  return [
    "-- GYMPRO: recupera lo que falte. No cambia lo que ya existe.",
    "begin;",
    ...dataSql(backup),
    "commit;",
  ].join("\n");
}

const MIGRATIONS = new URL("../../supabase/migrations/", import.meta.url);
const migrations = () =>
  readdirSync(fileURLToPath(MIGRATIONS))
    .sort()
    .map((name) => readFileSync(new URL(name, MIGRATIONS), "utf8"));

/**
 * Para un proyecto de Supabase vacío: tablas, funciones, permisos y datos, todo en
 * una transacción. Antes hay que crear las cuentas con los mismos correos.
 */
export function newProjectSql(backup: Backup): string {
  return [
    "-- GYMPRO: reconstruye un proyecto vacío. NO usar en un proyecto que ya tenga GYMPRO.",
    "begin;",
    ...migrations(),
    ...dataSql(backup),
    "commit;",
  ].join("\n");
}

/** PostgreSQL local y temporal con el mismo esquema que la aplicación. */
export async function createLocalDatabase(): Promise<PGlite> {
  const db = new PGlite();
  await db.exec(
    readFileSync(new URL("../../supabase/tests/supabase-stub.sql", import.meta.url), "utf8"),
  );
  for (const sql of migrations()) await db.exec(sql);
  await db.exec("set timezone = 'UTC'");
  return db;
}

export async function restoreIntoLocal(backup: Backup): Promise<PGlite> {
  const db = await createLocalDatabase();
  try {
    for (const { id, email } of backup.accounts) {
      await db.query("insert into auth.users (id, email) values ($1, $2)", [id, email]);
    }
    await db.exec(restoreSql(backup));
    return db;
  } catch (error) {
    await db.close();
    throw error;
  }
}

/** Filas y huella de cada tabla. La misma consulta sirve en Supabase para comparar. */
export async function fingerprints(db: PGlite) {
  const result = {} as Record<Table, { rows: number; hash: string }>;
  for (const table of TABLES) {
    const { rows } = await db.query<{ rows: number; hash: string }>(
      // Orden "C": igual en cualquier servidor, sea cual sea su idioma.
      `select count(*)::int as rows,
         md5(coalesce(string_agg(r::text, '|' order by r::text collate "C"), '')) as hash
       from public.${table} r`,
    );
    result[table] = rows[0];
  }
  return result;
}

/** Restaura en una base de datos temporal y compara fila a fila con la copia. */
export async function checkRestore(backup: Backup) {
  const db = await restoreIntoLocal(backup);
  try {
    const prints = await fingerprints(db);
    const result = [];
    for (const table of TABLES) {
      const { rows } = await db.query<{ same: number }>(
        `select count(*)::int as same from (
           select to_jsonb(r) from jsonb_populate_recordset(null::public.${table}, $1::jsonb) r
           intersect
           select to_jsonb(t) from public.${table} t
         ) x`,
        [JSON.stringify(backup.tables[table])],
      );
      const expected = backup.tables[table].length;
      const { rows: restored, hash } = prints[table];
      result.push({ table, expected, restored, hash, ok: rows[0].same === expected && restored === expected });
    }
    return result;
  } finally {
    await db.close();
  }
}
