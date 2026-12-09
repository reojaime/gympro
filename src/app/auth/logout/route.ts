import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import { getSupabaseEnv } from "@/lib/env";
import { isSameOrigin } from "@/lib/same-origin";
import { createClient } from "@/lib/supabase/server";

/**
 * Cierra la sesión de este dispositivo. Es una ruta propia (no una acción) para
 * que funcione aunque Supabase no responda: las cookies se borran siempre.
 */
export async function POST(request: NextRequest) {
  if (!isSameOrigin(request.headers)) return new NextResponse(null, { status: 403 });

  let revoked = false;
  const env = getSupabaseEnv();
  if (env) {
    try {
      const supabase = await createClient(env);
      const { error } = await supabase.auth.signOut({ scope: "local" });
      revoked = !error;
    } catch {
      revoked = false;
    }
  }

  const cookieStore = await cookies();
  for (const { name } of cookieStore.getAll()) {
    if (name.startsWith("sb-")) cookieStore.delete(name);
  }

  const target = new URL(revoked ? "/login" : "/login?aviso=salida-local", request.url);
  const response = NextResponse.redirect(target, 303);
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}
