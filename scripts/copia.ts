// `npm run copia`: descarga los datos, los guarda cifrados y comprueba que se pueden restaurar.
// La clave secreta se pide cada vez y no se guarda en ningún sitio.
import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { createClient } from "@supabase/supabase-js";
import { checkRestore, collect, open, seal, type Source } from "./backup/lib.ts";
import { askHidden } from "./backup/prompt.ts";
import { printCheck } from "./backup/report.ts";

const MIN_PASSPHRASE = 12;

async function askKey() {
  for (;;) {
    const key = await askHidden("Pega la clave secreta y pulsa Intro (no se verá): ");
    if (key.startsWith("sb_secret_")) return key;
    console.log("Esa no es: la clave secreta empieza por sb_secret_.");
  }
}

async function askPassphrase() {
  for (;;) {
    const first = await askHidden(`Contraseña para proteger la copia (mínimo ${MIN_PASSPHRASE} caracteres): `);
    if (first.length < MIN_PASSPHRASE) console.log("Demasiado corta.");
    else if ((await askHidden("Repítela: ")) !== first) console.log("No coinciden.");
    else return first;
  }
}

function supabaseSource(url: string, key: string): Source {
  const supabase = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  return {
    accounts: async () => {
      const accounts = [];
      for (let page = 1; ; page++) {
        const { data, error } = await supabase.auth.admin.listUsers({ page, perPage: 200 });
        if (error) throw new Error(`No se pudieron leer las cuentas: ${error.message}`);
        accounts.push(...data.users.map((u) => ({ id: u.id, email: u.email ?? "" })));
        if (data.users.length < 200) return accounts.sort((a, b) => a.id.localeCompare(b.id));
      }
    },
    page: async (table, from, to) => {
      const { data, error } = await supabase.from(table).select("*").order("id").range(from, to);
      if (error) {
        throw Object.assign(new Error(`No se pudo leer ${table}: ${error.message}`), { code: error.code });
      }
      return data;
    },
  };
}

async function main() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!url) throw new Error("Falta NEXT_PUBLIC_SUPABASE_URL en .env.local.");
  const project = new URL(url).hostname.split(".")[0];

  console.log("\nCopia de seguridad de GYMPRO\n");
  console.log("Abre esta página y copia la clave de «Secret keys»:");
  console.log(`https://supabase.com/dashboard/project/${project}/settings/api-keys\n`);
  const key = await askKey();
  const passphrase = await askPassphrase();

  console.log("\nDescargando…");
  const backup = await collect(supabaseSource(url, key), (table) =>
    console.log(`Aviso: la tabla ${table} todavía no existe en el servidor; la copia va sin ella.`),
  );

  const folder = join(homedir(), "Documents", "GYMPRO-copias");
  mkdirSync(folder, { recursive: true });
  const stamp = new Date().toLocaleString("sv-SE").slice(0, 19).replace(" ", "-").replaceAll(":", "");
  const file = join(folder, `gympro-${stamp}.copia`);
  writeFileSync(file, seal(backup, passphrase), { flag: "wx" });

  console.log("Comprobando que se puede restaurar…\n");
  try {
    // Se comprueba el archivo guardado, no los datos que hay en memoria.
    printCheck(await checkRestore(open(readFileSync(file), passphrase)));
  } catch (error) {
    renameSync(file, `${file}.NO-VALIDA`);
    throw error;
  }
  console.log(`\nCopia correcta y restauración comprobada (${backup.accounts.length} cuentas).`);
  console.log(`Guardada en: ${file}`);
}

main().catch((error: Error) => {
  console.error(`\nNo se ha podido completar: ${error.message}`);
  process.exitCode = 1;
});
