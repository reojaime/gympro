// Fase 6.3: los reintentos automáticos de guardado no pueden repetirse sin freno.
import { describe, expect, it } from "vitest";
import { createRetry, RETRY_TICK_MS } from "../src/features/workouts/retry";

/** Revisiones (una cada 5 s) en las que toca reintentar, si todos los intentos fallan. */
function attempts(ticks: number) {
  const retry = createRetry();
  retry.failed(); // el primer envío
  const when: number[] = [];
  for (let tick = 1; tick <= ticks; tick++) {
    if (retry.tick()) {
      when.push(tick);
      retry.failed();
    }
  }
  return when;
}

describe("reintentos de guardado", () => {
  it("sin fallos, lo pendiente se envía en la siguiente revisión", () => {
    const retry = createRetry();
    expect([retry.tick(), retry.tick()]).toEqual([true, true]);
  });

  it("cada fallo seguido duplica la espera", () => {
    const when = attempts(63);
    expect(when.map((tick) => (tick * RETRY_TICK_MS) / 1000)).toEqual([5, 15, 35, 75, 155, 315]);
  });

  it("la espera no pasa de 5 minutos: menos de 300 intentos al día", () => {
    const day = (24 * 60 * 60 * 1000) / RETRY_TICK_MS;
    const when = attempts(day);
    const gaps = when.slice(1).map((tick, i) => (tick - when[i]) * RETRY_TICK_MS);
    expect(Math.max(...gaps)).toBe(5 * 60 * 1000);
    expect(when.length).toBeLessThan(300);
  });

  it("tras un guardado correcto o al volver la conexión, empieza de nuevo", () => {
    const retry = createRetry();
    for (let i = 0; i < 6; i++) retry.failed();
    expect(retry.tick()).toBe(false);
    retry.reset();
    expect(retry.tick()).toBe(true);
    retry.failed();
    expect(retry.tick()).toBe(true);
  });
});
