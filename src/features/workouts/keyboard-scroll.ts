// Al cerrar el teclado numérico, la página vuelve a donde estaba antes de abrirlo.
// Si entretanto se hizo un desplazamiento a propósito (p. ej. subir la fila siguiente tras
// marcar una serie), ese manda y no se deshace.

export type Page = {
  scrollY: number;
  scrollTo(options: { top: number; behavior?: ScrollBehavior }): void;
};

/** Posición de la página antes de abrir el teclado. */
let origin: number | null = null;

export const RESTORE_AFTER_MS = 250;

/** Al enfocar un campo: solo el primero de una cadena fija el origen. */
export function rememberScroll(page: Page) {
  if (origin === null) origin = page.scrollY;
}

/** Un desplazamiento a propósito cancela la vuelta al origen. */
export function dropScroll() {
  origin = null;
}

/** Al soltar un campo: si el teclado se cierra de verdad, volver al origen. */
export function restoreScrollSoon(
  page: Page,
  editing: () => boolean,
  behavior: ScrollBehavior = "auto",
) {
  setTimeout(() => {
    // Si se pasa a otro campo, el teclado sigue abierto: se conserva el origen.
    if (editing() || origin === null) return;
    const to = origin;
    origin = null;
    if (Math.abs(page.scrollY - to) > 2) page.scrollTo({ top: to, behavior });
  }, RESTORE_AFTER_MS);
}
