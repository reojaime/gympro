/**
 * `fetch` lanza TypeError cuando la petición no llega al servidor: es falta de
 * conexión aunque el aparato diga estar conectado (wifi sin Internet).
 */
export function failureKind(error: unknown, online: boolean): "offline" | "error" {
  return !online || error instanceof TypeError ? "offline" : "error";
}

/** Cada cuánto se revisa si hay algo pendiente que reintentar. */
export const RETRY_TICK_MS = 5000;
/** Espera máxima entre intentos: 60 revisiones, 5 minutos. */
const MAX_TICKS = 60;

/**
 * Freno de los reintentos automáticos: cada fallo seguido duplica la espera.
 * No se rinde nunca, para que lo pendiente acabe llegando sin tocar nada.
 */
export function createRetry() {
  let failures = 0;
  let wait = 0;
  return {
    failed() {
      failures++;
      wait = Math.min(2 ** (failures - 1), MAX_TICKS);
    },
    reset() {
      failures = 0;
      wait = 0;
    },
    /** Se llama en cada revisión; true cuando toca intentarlo. */
    tick() {
      if (wait > 0) wait--;
      return wait === 0;
    },
  };
}
