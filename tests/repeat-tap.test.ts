// Qué toques cuentan como repetidos sin querer. Lo que pasa en la pantalla de verdad se
// prueba en browser/rest.test.ts.
import { describe, expect, it } from "vitest";
import { createTapGuard } from "@/features/workouts/repeat-tap";

const IGNORED = "ignorado";

/** Una pantalla de mentira: el toque lo recibe el botón que haya en ese punto, el último puesto. */
function screen() {
  const repeated = createTapGuard();
  let buttons: ReturnType<typeof make>[] = [];
  const make = (name: string, x: number, y: number, kind?: string, width = 56, height = 44) => {
    const self = {
      name,
      y,
      size: 1,
      dataset: { unToque: kind },
      getBoundingClientRect: () => ({
        left: x - (width / 2) * self.size,
        right: x + (width / 2) * self.size,
        top: self.y - (height / 2) * self.size,
        bottom: self.y + (height / 2) * self.size,
      }),
      closest: () => self,
    };
    return self;
  };
  let bar: ReturnType<typeof make> | undefined;
  const root = {
    querySelector: () => bar ?? null,
    querySelectorAll: (wanted: string) => buttons.filter((b) => wanted.includes(`"${b.dataset.unToque}"`)),
  } as unknown as Element;

  return {
    root,
    add(...options: Parameters<typeof make>) {
      const button = make(...options);
      buttons.push(button);
      return button;
    },
    /** La franja de abajo, desde esa altura. Tapa lo que haya debajo, pero no es un botón. */
    cover: (top: number) => void (bar = make("franja", 196, top + 60, undefined, 393, 120)),
    uncover: () => void (bar = undefined),
    remove: (name: string) => void (buttons = buttons.filter((b) => b.name !== name)),
    /** Las filas suben, con todo lo que llevan. */
    up: (pixels: number) => buttons.forEach((b) => (b.y -= pixels)),
    /** El botón que atiende el toque, «ignorado», o null si ahí no hay ninguno. */
    tap(x: number, y: number, timeStamp: number, detail = 1) {
      const under = (b: ReturnType<typeof make>) => {
        const box = b.getBoundingClientRect();
        return x >= box.left && x <= box.right && y >= box.top && y <= box.bottom;
      };
      const target = bar && under(bar) ? undefined : buttons.findLast(under);
      const ignored = repeated({
        target: (target ?? { closest: () => null }) as unknown as Element,
        currentTarget: root,
        timeStamp,
        clientX: x,
        clientY: y,
        detail,
      });
      return target && ignored ? IGNORED : (target?.name ?? null);
    },
  };
}

/** Dos filas como las de verdad: 54 px entre centros y 10 px entre botones. */
function rows() {
  const all = screen();
  return { ...all, one: all.add("serie 1", 340, 500, "hecha"), two: all.add("serie 2", 340, 554, "hecha") };
}

describe("toque repetido sin querer", () => {
  it("el primero vale; el mismo botón, enseguida, no; pasado el margen, sí", () => {
    const { tap } = rows();
    expect(tap(340, 500, 1000)).toBe("serie 1");
    expect(tap(340, 500, 1250)).toBe(IGNORED);
    expect(tap(314, 480, 1599)).toBe(IGNORED);
    expect(tap(340, 500, 1600)).toBe("serie 1");
  });

  it("insistir no alarga la espera, ni tocar un hueco entre medias la acorta", () => {
    const { tap } = rows();
    tap(340, 500, 1000);
    expect(tap(340, 500, 1300)).toBe(IGNORED);
    expect(tap(100, 200, 1400)).toBeNull();
    expect(tap(340, 500, 1580)).toBe(IGNORED);
    expect(tap(340, 500, 1600)).toBe("serie 1");
  });

  it("«Saltar» no vale recién marcada la serie, esté donde esté", () => {
    const { tap, add } = rows();
    tap(340, 500, 1000);
    add("Saltar", 340, 650, "saltar");
    expect(tap(340, 650, 1300)).toBe(IGNORED);
    expect(tap(340, 650, 1600)).toBe("Saltar");
  });

  describe("dos series seguidas a propósito valen las dos", () => {
    it("aunque los toques caigan casi juntos, en los bordes", () => {
      const { tap } = rows();
      expect(tap(340, 521, 1000)).toBe("serie 1");
      expect(tap(340, 533, 1250)).toBe("serie 2");
    });

    it("aunque al pulsarla encoja y varíe un píxel", () => {
      const { tap, two } = rows();
      tap(340, 521, 1000);
      two.size = 0.95;
      two.y += 1;
      expect(tap(340, 535, 1250)).toBe("serie 2");
    });

    it.each([2, 3])("hasta 2 px no es moverse (%i px)", (pixels) => {
      const { tap, up } = rows();
      tap(340, 521, 1000);
      up(pixels);
      expect(tap(340, 533, 1250)).toBe(pixels === 2 ? "serie 2" : IGNORED);
    });

    it.each([3, 12, 18, 22])("aunque las filas hayan subido %i px y se toque el centro", (pixels) => {
      const { tap, up } = rows();
      tap(340, 500, 1000);
      up(pixels);
      expect(tap(340, 554 - pixels, 1250)).toBe("serie 2");
    });
  });

  describe("si las filas suben y el dedo no se ha ido, no marca la siguiente", () => {
    it.each([
      ["en el mismo punto", 54, [340, 500], [340, 500]],
      ["de un lado a otro del botón", 54, [314, 500], [366, 500]],
      ["saliéndose por abajo", 20, [340, 519], [340, 534]],
      ["en diagonal", 40, [330, 505], [350, 525]],
    ])("%s", (_, pixels, first, second) => {
      const { tap, up } = rows();
      expect(tap(first[0], first[1], 1000)).toBe("serie 1");
      up(pixels);
      expect(tap(second[0], second[1], 1250)).toBe(IGNORED);
    });
  });

  it("no marca la serie que tapaba la franja, aunque no se haya movido", () => {
    const { tap, cover, uncover } = rows();
    cover(531);
    expect(tap(340, 518, 1000)).toBe("serie 1");
    uncover();
    expect(tap(340, 536, 1250)).toBe(IGNORED);
    expect(tap(340, 536, 1600)).toBe("serie 2");
  });

  it("ni la que ha llegado ahí por uno o dos píxeles: antes era un hueco", () => {
    const { tap, up } = rows();
    tap(340, 518, 1000);
    up(2);
    expect(tap(340, 531, 1250)).toBe(IGNORED);
    expect(tap(340, 533, 1300)).toBe("serie 2");
  });

  it("sí marca la que ya asomaba por encima de la franja", () => {
    const { tap, cover } = rows();
    cover(545);
    tap(340, 518, 1000);
    expect(tap(340, 536, 1250)).toBe("serie 2");
  });

  describe("junto al primer toque, otro botón no vale", () => {
    it.each([29, 30])("hasta 30 px del dedo (%i px)", (pixels) => {
      const { tap, add } = rows();
      add("Notas", 260, 500, undefined, 100);
      tap(314, 500, 1000);
      expect(tap(314 - pixels, 500, 1250)).toBe(pixels === 29 ? IGNORED : "Notas");
    });

    it("ni algo que no es un botón, como la casilla de calentamiento", () => {
      const repeated = createTapGuard();
      const { one, root } = rows();
      const click = { currentTarget: root, clientX: 340, detail: 1 };
      repeated({ ...click, target: one as unknown as Element, timeStamp: 1000, clientY: 518 });
      const box = { closest: () => null } as unknown as Element;
      expect(repeated({ ...click, target: box, timeStamp: 1250, clientY: 540 })).toBe(true);
      expect(repeated({ ...click, target: box, timeStamp: 1250, clientY: 560 })).toBe(false);
    });

    it.each(["Saltar", "Reanudar"])("ni una serie en el sitio que ocupaba «%s», de punta a punta", (name) => {
      const { tap, add, remove } = screen();
      add("serie", 340, 700, "hecha");
      add(name, 300, 700, name === "Reanudar" ? "reanudar" : "saltar", 160, 48);
      expect(tap(230, 700, 1000)).toBe(name);
      remove(name);
      expect(tap(340, 700, 1250)).toBe(IGNORED);
    });

    it("si acaba de aparecer", () => {
      const { tap, add } = rows();
      tap(320, 500, 1000);
      add("+15", 290, 500);
      expect(tap(310, 500, 1250)).toBe(IGNORED);
    });

    it("aunque ya estuviera: no es otra serie", () => {
      const { tap, add } = screen();
      add("última serie", 340, 500, "hecha");
      add("+ Calentamiento", 290, 556, undefined, 180, 48);
      tap(340, 518, 1000);
      expect(tap(340, 538, 1250)).toBe(IGNORED);
    });

    it.each(["Saltar", "Cerrar aviso", "Reanudar"])("ni una serie tras «%s», la tapara o no", (name) => {
      for (const y of [500, 462]) {
        const { tap, add, remove } = screen();
        add("serie", 332, y, "hecha");
        add(name, 347, 500, name === "Reanudar" ? "reanudar" : "saltar", 50, 48);
        expect(tap(330, 480, 1000)).toBe(name);
        remove(name);
        expect(tap(318, 482, 1250)).toBe(IGNORED);
      }
    });
  });

  it("lejos del primer toque, los demás botones responden", () => {
    const { tap, add } = rows();
    add("Notas", 100, 500);
    tap(340, 500, 1000);
    expect(tap(100, 500, 1250)).toBe("Notas");
  });

  it("si entre medias se ha tocado otro botón, ya no es un doble toque", () => {
    const { tap, add } = rows();
    add("Notas", 100, 500);
    add("Opciones", 290, 500, undefined, 40);
    tap(320, 500, 1000);
    expect(tap(100, 500, 1150)).toBe("Notas");
    expect(tap(300, 500, 1300)).toBe("Opciones");
  });

  it("los botones normales admiten toques seguidos", () => {
    const { tap, add } = screen();
    add("+15", 200, 600);
    expect([tap(200, 600, 1000), tap(200, 600, 1100), tap(200, 600, 1200)]).toEqual(["+15", "+15", "+15"]);
  });

  it("sin posición (teclado) solo cuenta el mismo botón, y «Saltar»", () => {
    const { tap, add } = rows();
    tap(340, 500, 1000, 0);
    expect(tap(340, 500, 1100, 0)).toBe(IGNORED);
    add("encima", 340, 500);
    expect(tap(340, 500, 1200, 0)).toBe("encima");
    tap(340, 554, 2000, 0);
    add("Saltar", 340, 650, "saltar");
    expect(tap(340, 650, 2300, 0)).toBe(IGNORED);
    expect(tap(340, 650, 2600, 0)).toBe("Saltar");
  });
});
