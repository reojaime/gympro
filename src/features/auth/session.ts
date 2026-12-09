import { redirect } from "next/navigation";
import { cache } from "react";
import { getSupabaseEnv } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";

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
