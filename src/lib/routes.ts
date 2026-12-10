// Todo es privado salvo lo que aparece aquí.
const PUBLIC_PATHS = new Set([
  "/login",
  "/recuperar",
  "/auth/confirm",
  "/auth/logout",
  // No lleva datos: solo enseña lo que ya está guardado en el dispositivo.
  "/sin-conexion",
]);

export function isPublicPath(pathname: string) {
  return PUBLIC_PATHS.has(pathname);
}
