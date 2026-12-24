// Qué toques cuentan como repetidos sin querer. Lo que pasa en la pantalla de verdad se
// prueba en browser/rest.test.ts.
import { describe, expect, it } from "vitest";
import { createTapGuard, REPEAT_MS } from "@/features/workouts/repeat-tap";

/** Un botón: con `kind`, de los que solo atienden un toque. */
const button = (kind?: string) => {
  const element = { dataset: { unToque: kind } };
  return { closest: () => (kind ? element : null) } as unknown as Element;
};
const click = (target: Element, timeStamp: number, y = 0, detail = 1) => ({
  target,
  timeStamp,
  clientX: 340,
  clientY: y,
  detail,
});

describe("toque repetido sin querer", () => {
  const first = button("hecha");
  const other = button("hecha");
  const skip = button("saltar");
  const plain = button();

  it("el primero vale; el mismo botón, enseguida, no; pasado el margen, sí", () => {
    const repeated = createTapGuard();
    expect(repeated(click(first, 1000))).toBe(false);
    expect(repeated(click(first, 1250))).toBe(true);
    expect(repeated(click(first, 1000 + REPEAT_MS))).toBe(false);
  });

  it("insistir no alarga la espera", () => {
    const repeated = createTapGuard();
    repeated(click(first, 1000));
    repeated(click(first, 1300));
    repeated(click(first, 1580));
    expect(repeated(click(first, 1000 + REPEAT_MS))).toBe(false);
  });

  it("en el mismo punto no vale aunque ahora haya otro botón", () => {
    for (const target of [other, plain]) {
      const repeated = createTapGuard();
      repeated(click(first, 1000, 500));
      expect(repeated(click(target, 1250, 510))).toBe(true);
    }
  });

  it("en otro punto, otra serie u otro botón sí valen", () => {
    for (const target of [other, plain]) {
      const repeated = createTapGuard();
      repeated(click(first, 1000, 500));
      expect(repeated(click(target, 1250, 554))).toBe(false);
    }
  });

  it("«Saltar» no vale recién marcada la serie, esté donde esté", () => {
    const repeated = createTapGuard();
    repeated(click(first, 1000, 400));
    expect(repeated(click(skip, 1300, 650))).toBe(true);
    expect(repeated(click(skip, 1000 + REPEAT_MS, 650))).toBe(false);
  });

  it("los botones normales admiten toques seguidos", () => {
    const repeated = createTapGuard();
    expect(repeated(click(plain, 1000))).toBe(false);
    expect(repeated(click(plain, 1100))).toBe(false);
  });

  it("con el teclado, que no da posición, el siguiente botón responde enseguida", () => {
    const repeated = createTapGuard();
    repeated(click(first, 1000, 0, 0));
    expect(repeated(click(plain, 1200, 0, 0))).toBe(false);
    expect(repeated(click(first, 1300, 0, 0))).toBe(true);
  });
});
