import { redirect } from "next/navigation";
import { cache } from "react";
import { getSupabaseEnv } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import { EMAIL_RECOVERY_ENABLED, isRecentRecovery } from "./recovery";

/** Usuario verificado contra el servidor de Auth, o null. */
export const getUser = cache(async () => {
  const env = getSupabaseEnv();
  if (!env) return null;
  const supabase = await createClient(env);
  const { data, error } = await supabase.auth.getUser();
  return error ? null : data.user;
});

/** Llamar en cada página y acción privada. */
export async function requireUser() {
  const user = await getUser();
  if (!user) redirect("/login");
  return user;
}

/** Solo para sesiones abiertas con un enlace de recuperación reciente. */
export async function requireRecovery() {
  await requireUser();
  if (!EMAIL_RECOVERY_ENABLED) redirect("/cambiar-contrasena");
  const env = getSupabaseEnv();
  if (!env) redirect("/login");
  const supabase = await createClient(env);
  const { data } = await supabase.auth.getClaims();
  if (!isRecentRecovery(data?.claims.amr)) redirect("/cambiar-contrasena");
}
