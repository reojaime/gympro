// `npm run copia:restaurar -- "archivo.copia"`: comprueba una copia guardada.
// Con --sql escribe además el SQL que recupera lo que falte.
import { readFileSync, writeFileSync } from "node:fs";
import { checkRestore, open, restoreSql } from "./backup/lib.ts";
import { askHidden } from "./backup/prompt.ts";
import { printCheck } from "./backup/report.ts";

async function main() {
  const args = process.argv.slice(2);
  const file = args.find((a) => a !== "--sql");
  if (!file) throw new Error('Indica el archivo: npm run copia:restaurar -- "ruta\\de\\la.copia"');

  const backup = open(readFileSync(file), await askHidden("Contraseña de la copia: "));
  console.log(`\nCopia del ${new Date(backup.createdAt).toLocaleString("es-ES")}\n`);
  printCheck(await checkRestore(backup));
  console.log("\nLa copia se puede restaurar.");

  if (args.includes("--sql")) {
    const sql = `${file}.restaurar.sql`;
    writeFileSync(sql, restoreSql(backup), { flag: "wx" });
    console.log(`SQL escrito en: ${sql}`);
    console.log("Contiene tus datos SIN cifrar: bórralo en cuanto termines.");
  }
}

main().catch((error: Error) => {
  console.error(`\nNo se ha podido completar: ${error.message}`);
  process.exitCode = 1;
});
