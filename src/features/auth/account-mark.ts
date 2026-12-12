// Marca de quién es la sesión de este navegador y de cuál de sus entradas. La cambian
// solo las respuestas que entran o salen de una cuenta, así que una página que llega
// tarde no puede hacerse pasar por la de ahora. No da acceso a nada: lleva el mismo
// identificador que ya se guarda en el dispositivo.
export const ACCOUNT_COOKIE = "gympro-cuenta";

export const accountCookieOptions = {
  // La lee el navegador para descartar respuestas antiguas.
  httpOnly: false,
  sameSite: "lax",
  secure: process.env.NODE_ENV === "production",
  path: "/",
  maxAge: 60 * 60 * 24 * 400,
} as const;

/** Distinta en cada entrada: así se reconocen las páginas pedidas antes de ella. */
export const newAccountMark = (userId: string) => `${userId}.${crypto.randomUUID()}`;

export const markOwner = (mark: string) => mark.split(".")[0];

/** null si no hay marca: sesión abierta antes de que existiera. "" si no hay nadie. */
export function readAccountMark(cookies?: string): string | null {
  try {
    const found = (cookies ?? document.cookie)
      .split("; ")
      .find((entry) => entry.startsWith(`${ACCOUNT_COOKIE}=`));
    return found === undefined ? null : found.slice(ACCOUNT_COOKIE.length + 1);
  } catch {
    return null;
  }
}

/** Solo desde el navegador, y solo para una sesión que aún no tiene marca. */
export function writeAccountMark(value: string) {
  try {
    const secure = globalThis.location?.protocol === "https:" ? "; secure" : "";
    document.cookie = `${ACCOUNT_COOKIE}=${value}; path=/; max-age=${accountCookieOptions.maxAge}; samesite=lax${secure}`;
  } catch {
    // Sin documento o sin cookies no hay marca que dejar.
  }
}
