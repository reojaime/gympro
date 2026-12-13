/**
 * `fetch` lanza TypeError cuando la petición no llega al servidor: es falta de
 * conexión aunque el aparato diga estar conectado (wifi sin Internet).
 */
export function failureKind(error: unknown, online: boolean): "offline" | "error" {
  return !online || error instanceof TypeError ? "offline" : "error";
}

/** "unreadable": no se puede leer lo pendiente guardado en el dispositivo. */
export type Problem = "offline" | "error" | "wrong_user" | "unreadable";
export type SaveState = "checking" | "saved" | "saving" | "pending" | "damaged" | Problem;

/**
 * Solo es «guardado» si no queda nada por enviar, no hay cambios ilegibles sin revisar
 * y el servidor ya ha respondido.
 */
export function saveState({
  problem,
  sending,
  pending,
  verified,
  damaged,
}: {
  problem: Problem | null;
  sending: boolean;
  pending: number;
  verified: boolean;
  damaged: boolean;
}): SaveState {
  if (problem) return problem;
  if (sending) return "saving";
  if (pending) return "pending";
  if (damaged) return "damaged";
  return verified ? "saved" : "checking";
}

/** Cada cuánto se revisa si hay algo pendiente que reintentar. */
export const RETRY_TICK_MS = 5000;
/** Espera máxima entre intentos: 60 revisiones, 5 minutos. */
const MAX_TICKS = 60;

/** Errores seguidos del servidor tras los que se deja de insistir solo. */
export const MAX_ERRORS = 10;

/**
 * Freno de los reintentos automáticos: cada fallo seguido duplica la espera.
 * - Sin conexión no se rinde nunca: no gasta nada y lo pendiente acabará llegando.
 * - Si el servidor falla MAX_ERRORS veces, o el error no se arregla reintentando, se
 *   para. Lo pendiente se conserva y se puede volver a intentar a mano.
 */
export function createRetry() {
  let failures = 0;
  let errors = 0;
  let wait = 0;
  let stopped = false;
  return {
    failed(kind: "offline" | "error" | "permanent" = "offline") {
      failures++;
      if (kind === "error") errors++;
      if (kind === "permanent" || errors >= MAX_ERRORS) stopped = true;
      wait = Math.min(2 ** (failures - 1), MAX_TICKS);
    },
    reset() {
      failures = 0;
      errors = 0;
      wait = 0;
      stopped = false;
    },
    get stopped() {
      return stopped;
    },
    /** Se llama en cada revisión; true cuando toca intentarlo. */
    tick() {
      if (stopped) return false;
      if (wait > 0) wait--;
      return wait === 0;
    },
  };
}
