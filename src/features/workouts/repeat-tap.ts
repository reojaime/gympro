// Doble toque sin querer. Al marcar una serie, la pantalla cambia bajo el dedo: aparece el
// descanso con «Saltar» y las filas pueden subir. El segundo toque saltaba el descanso,
// desmarcaba la serie o marcaba la siguiente. Aquí se reconoce para no hacerle caso; el
// primero siempre actúa en el acto.
import type { MouseEvent } from "react";

/** Más de lo que dura un doble toque, menos de lo que se tarda en cambiar de idea. */
export const REPEAT_MS = 600;
/** Lo que se desvía el dedo en un doble toque. Entre los centros de dos series hay 54 px. */
const SLIP_PX = 30;
/** Al pulsarlo encoge, y su centro puede variar una fracción de píxel: eso no es moverse. */
const STILL_PX = 2;

type Click = Pick<
  MouseEvent<Element>,
  "target" | "currentTarget" | "timeStamp" | "clientX" | "clientY" | "detail"
>;

const inside = (box: DOMRect, x: number, y: number) =>
  x >= box.left && x <= box.right && y >= box.top && y <= box.bottom;
const middle = (box: DOMRect) => ({ x: (box.left + box.right) / 2, y: (box.top + box.bottom) / 2 });
const still = (a: DOMRect, b: DOMRect) =>
  Math.hypot(middle(a).x - middle(b).x, middle(a).y - middle(b).y) <= STILL_PX;

/**
 * Devuelve true si el clic repite el anterior y hay que ignorarlo. Solo cuenta justo
 * después de un botón con `data-un-toque`, durante `REPEAT_MS`; insistir no alarga la espera.
 */
export function createTapGuard() {
  let last:
    | {
        button: Element;
        at: number;
        x: number;
        y: number;
        box: DOMRect;
        /** Lo que tapaba la franja de abajo. */
        bar?: DOMRect;
        sets: Map<Element | null, DOMRect>;
      }
    | undefined;

  /** Otra serie que ya estaba en ese punto, quieta y a la vista: se ha tocado a propósito. */
  const wasThere = (button: Element | null, x: number, y: number) => {
    const before = last?.sets.get(button);
    if (!button || !before || !inside(before, x, y)) return false;
    if (last?.bar && inside(last.bar, x, y)) return false;
    return still(before, button.getBoundingClientRect());
  };

  return ({ target, currentTarget: screen, timeStamp: at, clientX: x, clientY: y, detail }: Click) => {
    const button = (target as Element).closest<HTMLElement>("button, a");
    const kind = button?.dataset.unToque;

    if (last && at - last.at < REPEAT_MS) {
      if (button === last.button) return true;
      // Nadie salta a propósito un descanso que acaba de aparecer.
      if (kind === "saltar") return true;
      // El dedo no se ha ido. Con el teclado (detail 0) no hay dedo.
      const near = Math.hypot(x - last.x, y - last.y) < SLIP_PX || inside(last.box, x, y);
      if (detail > 0 && near && !wasThere(button, x, y)) return true;
    }

    // Un hueco no cuenta como otro toque: la espera sigue.
    if (!button) return false;
    last = undefined;
    if (kind) {
      const sets = kind === "hecha" ? [...screen.querySelectorAll('[data-un-toque="hecha"]')] : [];
      last = {
        button,
        at,
        x,
        y,
        box: button.getBoundingClientRect(),
        bar: screen.querySelector("[data-descanso]")?.getBoundingClientRect(),
        sets: new Map(sets.map((set) => [set, set.getBoundingClientRect()])),
      };
    }
    return false;
  };
}
