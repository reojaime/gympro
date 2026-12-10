import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { contentSecurityPolicy } from "@/lib/csp";
import { getSupabaseEnv } from "@/lib/env";
import { isPublicPath } from "@/lib/routes";
import { cookieOptions } from "@/lib/supabase/cookies";

/**
 * Renueva la sesión y hace una primera barrera de acceso. No sustituye a la
 * comprobación de cada página privada ni a RLS en la base de datos.
 */
export async function proxy(request: NextRequest) {
  // Next lee la política de la petición para marcar sus propios scripts.
  const nonce = btoa(crypto.randomUUID());
  const policy = contentSecurityPolicy(nonce, process.env.NODE_ENV === "development");
  request.headers.set("Content-Security-Policy", policy);

  const response = await handle(request);
  response.headers.set("Content-Security-Policy", policy);
  // Ninguna respuesta dependiente de la sesión debe quedar en caché.
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

async function handle(request: NextRequest) {
  const { pathname } = request.nextUrl;
  // Al cerrar sesión no se renueva nada: la propia ruta borra las cookies.
  if (pathname === "/auth/logout") return NextResponse.next({ request });

  const isPublic = isPublicPath(pathname);
  const env = getSupabaseEnv();
  if (!env) return isPublic ? NextResponse.next({ request }) : toLogin(request);

  let response = NextResponse.next({ request });
  const supabase = createServerClient(env.url, env.publishableKey, {
    cookieOptions,
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(cookiesToSet, headers) {
        for (const { name, value } of cookiesToSet) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of cookiesToSet) {
          response.cookies.set(name, value, options);
        }
        for (const [key, value] of Object.entries(headers)) response.headers.set(key, value);
      },
    },
  });

  const { data } = await supabase.auth.getClaims();
  if (data?.claims || isPublic) return response;

  const redirect = toLogin(request);
  for (const cookie of response.cookies.getAll()) redirect.cookies.set(cookie);
  return redirect;
}

function toLogin(request: NextRequest) {
  return NextResponse.redirect(new URL("/login", request.url));
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|sw.js|manifest.webmanifest|iconos/).*)"],
};
