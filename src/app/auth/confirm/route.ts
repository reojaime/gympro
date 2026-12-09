import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";
import { getSupabaseEnv } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";

/**
 * Destino de los enlaces de correo (recuperación e invitación).
 * El destino final es fijo: no se acepta ninguna URL por parámetro.
 */
export async function GET(request: NextRequest) {
  const env = getSupabaseEnv();
  const params = request.nextUrl.searchParams;
  const code = params.get("code");
  const tokenHash = params.get("token_hash");
  const type = params.get("type");

  let verified = false;
  if (env) {
    const supabase = await createClient(env);
    if (tokenHash && (type === "recovery" || type === "invite")) {
      const { error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
      verified = !error;
    } else if (code) {
      const { error } = await supabase.auth.exchangeCodeForSession(code);
      verified = !error;
    }
  }

  redirect(verified ? "/actualizar-contrasena" : "/login?error=enlace");
}
