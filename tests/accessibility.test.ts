// Accesibilidad que se puede comprobar sin navegador. El resto (contraste, foco,
// lector de pantalla) se revisa con axe en el navegador: ver docs/accesibilidad.md.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { copyPreviousLabel, recordReason, shortSet } from "../src/features/workouts/records";

const app = join(import.meta.dirname, "..", "src", "app");

// La raíz solo redirige: nunca se llega a ver.
const pages = readdirSync(app, { recursive: true, encoding: "utf8" })
  .map((file) => file.replaceAll("\\", "/"))
  .filter((file) => file.endsWith("/page.tsx"));

const titleOf = (file: string) =>
  readFileSync(join(app, file), "utf8").match(/export const metadata\b[^{]*\{\s*title: "([^"]+)"/)?.[1];

describe("título de cada pantalla (WCAG 2.4.2)", () => {
  it.each(pages)("%s tiene título propio", (file) => {
    expect(titleOf(file)).toBeTruthy();
  });

  it("no hay dos pantallas con el mismo título", () => {
    const titles = pages.map(titleOf);
    expect(new Set(titles).size).toBe(titles.length);
  });

  it("el nombre de la aplicación se añade a todos", () => {
    expect(readFileSync(join(app, "layout.tsx"), "utf8")).toContain('template: "%s · GYMPRO"');
  });
});

describe("botón «Anterior» (WCAG 2.5.3: el nombre incluye lo que se ve)", () => {
  const previous = { weight: 47.5, reps: 8, rir: null, rpe: null, warmup: false };

  it.each(["external", "bodyweight", "assisted"] as const)("con carga %s", (loadType) => {
    const label = copyPreviousLabel(previous, loadType, "serie 1");
    expect(label.startsWith(shortSet(previous, loadType))).toBe(true);
    expect(label).toContain("copiar en serie 1");
  });
});

describe("un récord se explica igual en todas las pantallas", () => {
  it("dice qué se ha mejorado", () => {
    expect(recordReason("weight", "external")).toBe("más peso");
    expect(recordReason("weight", "bodyweight")).toBe("más lastre");
    expect(recordReason("weight", "assisted")).toBe("menos ayuda");
    expect(recordReason("reps", "external")).toBe("más repeticiones con ese peso");
  });
});
