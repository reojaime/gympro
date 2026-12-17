// Teclado numérico y desplazamiento: sin navegador, con una página simulada.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  dropScroll,
  RESTORE_AFTER_MS,
  rememberScroll,
  restoreScrollSoon,
  type Page,
} from "@/features/workouts/keyboard-scroll";

const page = (y = 0): Page & { scrollY: number } => {
  const p = { scrollY: y, scrollTo: ({ top }: { top: number }) => void (p.scrollY = top) };
  return p;
};

describe("teclado y desplazamiento", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    dropScroll();
  });
  afterEach(() => vi.useRealTimers());

  it("al cerrar el teclado sin más, la página vuelve a donde estaba", () => {
    const p = page(100);
    rememberScroll(p);
    p.scrollY = 400; // el teclado subió la página
    restoreScrollSoon(p, () => false);
    vi.advanceTimersByTime(RESTORE_AFTER_MS);
    expect(p.scrollY).toBe(100);
  });

  it("al pasar de un campo a otro no vuelve hasta cerrar el teclado", () => {
    const p = page(100);
    rememberScroll(p);
    p.scrollY = 400;
    restoreScrollSoon(p, () => true); // el siguiente campo ya tiene el foco
    rememberScroll(p); // y no cambia el origen
    vi.advanceTimersByTime(RESTORE_AFTER_MS);
    expect(p.scrollY).toBe(400);
    restoreScrollSoon(p, () => false);
    vi.advanceTimersByTime(RESTORE_AFTER_MS);
    expect(p.scrollY).toBe(100);
  });

  it("marcar una serie justo al soltar el campo: el desplazamiento a propósito no se deshace", () => {
    const p = page(100);
    rememberScroll(p);
    p.scrollY = 400;
    restoreScrollSoon(p, () => false); // el campo pierde el foco al tocar «Hecha»
    // Antes de que acabe la espera, el toque sube la fila siguiente sobre el descanso.
    dropScroll();
    p.scrollY = 460;
    vi.advanceTimersByTime(RESTORE_AFTER_MS * 2);
    expect(p.scrollY).toBe(460);
  });

  it("tras marcar la serie, el siguiente campo vuelve a fijar su propio origen", () => {
    const p = page(100);
    rememberScroll(p);
    restoreScrollSoon(p, () => false);
    dropScroll();
    vi.advanceTimersByTime(RESTORE_AFTER_MS);
    p.scrollY = 460;
    rememberScroll(p);
    p.scrollY = 700;
    restoreScrollSoon(p, () => false);
    vi.advanceTimersByTime(RESTORE_AFTER_MS);
    expect(p.scrollY).toBe(460);
  });
});
