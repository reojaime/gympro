// Doble toque sin querer. Al marcar una serie, la pantalla cambia bajo el dedo: aparece el
// descanso con «Saltar» y las filas pueden subir. El segundo toque saltaba el descanso,
// desmarcaba la serie o marcaba la siguiente. Aquí se reconoce para no hacerle caso; el
// primero siempre actúa en el acto.

/** Más de lo que dura un doble toque, menos de lo que se tarda en cambiar de idea. */
export const REPEAT_MS = 600;
/** El mismo dedo no se mueve más; dos filas de series están más separadas. */
const SAME_SPOT_PX = 30;

type Click = Pick<MouseEvent, "target" | "timeStamp" | "clientX" | "clientY" | "detail">;

/**
 * Devuelve true si el clic repite el anterior y hay que ignorarlo. Solo cuenta desde un
 * botón con `data-un-toque`, durante `REPEAT_MS`, e insistir no alarga la espera.
 */
export function createTapGuard() {
  let last: { control: Element; at: number; x: number; y: number } | undefined;

  return ({ target, timeStamp: at, clientX: x, clientY: y, detail }: Click) => {
    const control = (target as Element).closest<HTMLElement>("[data-un-toque]");
    if (last && at - last.at < REPEAT_MS) {
      if (control === last.control) return true;
      // Nadie salta a propósito un descanso que acaba de aparecer.
      if (control?.dataset.unToque === "saltar") return true;
      // Con el teclado (detail 0) no hay posición que comparar.
      if (detail > 0 && Math.hypot(x - last.x, y - last.y) < SAME_SPOT_PX) return true;
    }
    if (control) last = { control, at, x, y };
    return false;
  };
}
