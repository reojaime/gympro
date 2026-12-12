import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import { accountCookieOptions, ACCOUNT_COOKIE, markOwner } from "@/features/auth/account-mark";
import { OTHER_ACCOUNT_PATH, OWNER_FIELD } from "@/features/auth/owner";
import { getSupabaseEnv } from "@/lib/env";
import { isSameOrigin } from "@/lib/same-origin";
import { createClient } from "@/lib/supabase/server";

/**
 * Cierra la sesión de este dispositivo. Es una ruta propia (no una acción) para
 * que funcione aunque Supabase no responda: las cookies se borran siempre.
 */
export async function POST(request: NextRequest) {
  if (!isSameOrigin(request.headers)) return new NextResponse(null, { status: 403 });

  const env = getSupabaseEnv();
  let supabase: Awaited<ReturnType<typeof createClient>> | null = null;
  let signedIn: string | undefined;
  if (env) {
    try {
      supabase = await createClient(env);
      signedIn = (await supabase.auth.getClaims()).data?.claims.sub;
    } catch {
      // Sin respuesta queda la marca para saber de quién es.
    }
  }

  // Un Perfil antiguo no cierra la sesión de quien haya entrado después.
  const cookieStore = await cookies();
  const owner = await request.formData().then((form) => form.get(OWNER_FIELD), () => null);
  const mark = cookieStore.get(ACCOUNT_COOKIE)?.value;
  if (!owner || (mark && markOwner(mark) !== owner) || (signedIn && signedIn !== owner)) {
    return redirect(request, OTHER_ACCOUNT_PATH);
  }

  let revoked = false;
  if (supabase) {
    try {
      const { error } = await supabase.auth.signOut({ scope: "local" });
      revoked = !error;
    } catch {
      revoked = false;
    }
  }

  for (const { name } of cookieStore.getAll()) {
    if (name.startsWith("sb-")) cookieStore.delete(name);
  }

  cookieStore.set(ACCOUNT_COOKIE, "", accountCookieOptions);

  return redirect(request, revoked ? "/login" : "/login?aviso=salida-local");
}

function redirect(request: NextRequest, path: string) {
  const response = NextResponse.redirect(new URL(path, request.url), 303);
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}
