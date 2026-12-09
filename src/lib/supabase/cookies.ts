import type { CookieOptionsWithName } from "@supabase/ssr";

// La sesión solo se usa en el servidor: JavaScript del navegador no puede leerla.
export const cookieOptions: CookieOptionsWithName = {
  httpOnly: true,
  sameSite: "lax",
  secure: process.env.NODE_ENV === "production",
  path: "/",
};
