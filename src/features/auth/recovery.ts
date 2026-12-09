/**
 * Recuperación por correo DESACTIVADA: no se ha podido validar de extremo a extremo.
 * Mientras tanto la hace el administrador (README, «Recuperar una contraseña»).
 * Antes de publicar: configurar el envío de correo, poner true y probarla.
 */
export const EMAIL_RECOVERY_ENABLED: boolean = false;

const WINDOW_SECONDS = 15 * 60;
const CLOCK_SKEW_SECONDS = 30; // diferencia tolerada entre relojes de servidores

/**
 * ¿La sesión viene de un enlace de recuperación abierto hace poco? Mira el claim
 * `amr` del token (firmado por Supabase). Solo vale el método "recovery".
 */
export function isRecentRecovery(amr: unknown, nowSeconds = Date.now() / 1000) {
  if (!Array.isArray(amr)) return false;
  return amr.some((entry) => {
    if (entry?.method !== "recovery" || typeof entry.timestamp !== "number") return false;
    const age = nowSeconds - entry.timestamp;
    return age >= -CLOCK_SKEW_SECONDS && age <= WINDOW_SECONDS;
  });
}
