import type { checkRestore } from "./lib.ts";

/** Muestra solo recuentos y huellas, ningún dato personal. Lanza si algo no cuadra. */
export function printCheck(result: Awaited<ReturnType<typeof checkRestore>>) {
  for (const { table, expected, restored, hash, ok } of result) {
    console.log(`  ${ok ? "OK " : "MAL"} ${table.padEnd(20)} ${String(restored).padStart(5)} de ${expected}  ${hash}`);
  }
  if (result.some((r) => !r.ok)) throw new Error("La restauración no coincide con la copia.");
}
