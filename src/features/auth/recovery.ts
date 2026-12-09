// Métodos de acceso que demuestran control del correo (claim `amr` del token,
// firmado por Supabase).
const EMAIL_METHODS = new Set(["recovery", "otp", "invite", "magiclink"]);
const WINDOW_SECONDS = 15 * 60;

/** ¿La sesión viene de un enlace de correo abierto hace poco? */
export function isRecentRecovery(amr: unknown, nowSeconds = Date.now() / 1000) {
  if (!Array.isArray(amr)) return false;
  return amr.some(
    (entry) =>
      EMAIL_METHODS.has(entry?.method) &&
      typeof entry.timestamp === "number" &&
      nowSeconds - entry.timestamp <= WINDOW_SECONDS,
  );
}
