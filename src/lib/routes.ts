// Todo es privado salvo lo que aparece aquí.
const PUBLIC_PATHS = new Set(["/login", "/recuperar", "/auth/confirm", "/auth/logout"]);

export function isPublicPath(pathname: string) {
  return PUBLIC_PATHS.has(pathname);
}
