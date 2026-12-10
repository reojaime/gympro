// `npm run copia:restaurar -- "archivo.copia"`: comprueba una copia guardada.
// Con --sql escribe además el SQL que recupera lo que falte.
// Con --proyecto-nuevo, el SQL que reconstruye un proyecto de Supabase vacío.
import { readFileSync, writeFileSync } from "node:fs";
import { checkRestore, newProjectSql, open, restoreSql } from "./backup/lib.ts";
import { askHidden } from "./backup/prompt.ts";
import { printCheck } from "./backup/report.ts";

async function main() {
  const args = process.argv.slice(2);
  const file = args.find((a) => !a.startsWith("--"));
  if (!file) throw new Error('Indica el archivo: npm run copia:restaurar -- "ruta\\de\\la.copia"');

  const backup = open(readFileSync(file), await askHidden("Contraseña de la copia: "));
  console.log(`\nCopia del ${new Date(backup.createdAt).toLocaleString("es-ES")}\n`);
  printCheck(await checkRestore(backup));
  console.log("\nLa copia se puede restaurar.");

  const wanted = [
    { option: "--sql", suffix: "restaurar", build: restoreSql },
    { option: "--proyecto-nuevo", suffix: "proyecto-nuevo", build: newProjectSql },
  ].filter(({ option }) => args.includes(option));
  for (const { suffix, build } of wanted) {
    const sql = `${file}.${suffix}.sql`;
    writeFileSync(sql, build(backup), { flag: "wx" });
    console.log(`SQL escrito en: ${sql}`);
    console.log("Contiene tus datos SIN cifrar: bórralo en cuanto termines.");
  }
}

main().catch((error: Error) => {
  console.error(`\nNo se ha podido completar: ${error.message}`);
  process.exitCode = 1;
});
