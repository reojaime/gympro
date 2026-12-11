// Fase 6.3: los reintentos automáticos de guardado no pueden repetirse sin freno.
import { describe, expect, it } from "vitest";
import { saveState, createRetry, failureKind, MAX_ERRORS, RETRY_TICK_MS } from "../src/features/workouts/retry";

// Fase 6.5: sin red no se debe ofrecer «Descartar», porque el cambio es bueno.
describe("por qué ha fallado un envío", () => {
  it("si la petición no llega a salir, es falta de conexión (aunque haya wifi)", () => {
    expect(failureKind(new TypeError("Failed to fetch"), true)).toBe("offline");
    expect(failureKind(new Error("lo que sea"), false)).toBe("offline");
  });

  it("si el servidor responde mal, es un error", () => {
    expect(failureKind(new Error("An unexpected response was received"), true)).toBe("error");
  });
});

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

describe("cuándo deja de insistir solo", () => {
  const stillTrying = (retry: ReturnType<typeof createRetry>) => {
    for (let tick = 0; tick < 100; tick++) if (retry.tick()) return true;
    return false;
  };

  it("un error que no se arregla solo no se reintenta", () => {
    const retry = createRetry();
    retry.failed("permanent");
    expect(retry.stopped).toBe(true);
    expect(stillTrying(retry)).toBe(false);
  });

  it(`tras ${MAX_ERRORS} errores seguidos del servidor se para`, () => {
    const retry = createRetry();
    for (let i = 1; i < MAX_ERRORS; i++) retry.failed("error");
    expect(stillTrying(retry)).toBe(true);
    retry.failed("error");
    expect(stillTrying(retry)).toBe(false);
  });

  it("sin conexión no se rinde: no gasta nada y acabará llegando", () => {
    const retry = createRetry();
    for (let i = 0; i < 500; i++) retry.failed("offline");
    expect(retry.stopped).toBe(false);
    expect(stillTrying(retry)).toBe(true);
  });

  it("al pedirlo a mano o al volver la conexión se vuelve a intentar", () => {
    const retry = createRetry();
    retry.failed("permanent");
    retry.reset();
    expect(retry.stopped).toBe(false);
    expect(retry.tick()).toBe(true);
  });
});

describe("qué se dice del guardado", () => {
  const quiet = { problem: null, sending: false, pending: 0, verified: true, damaged: false };

  it("con cambios ilegibles sin revisar no hay confirmación en verde", () => {
    expect(saveState({ ...quiet, damaged: true })).toBe("damaged");
    expect(saveState({ ...quiet, damaged: true, pending: 1 })).toBe("pending");
  });

  it("no dice «guardado» antes de haberlo comprobado", () => {
    expect(saveState({ ...quiet, verified: false })).toBe("checking");
  });

  it("lo dice cuando el servidor ha respondido y no queda nada", () => {
    expect(saveState(quiet)).toBe("saved");
  });

  it("lo que queda por enviar y los problemas van por delante", () => {
    expect(saveState({ ...quiet, pending: 2, verified: false })).toBe("pending");
    expect(saveState({ ...quiet, pending: 1, sending: true })).toBe("saving");
    expect(saveState({ ...quiet, pending: 1, sending: true, problem: "offline" })).toBe("offline");
  });
});
