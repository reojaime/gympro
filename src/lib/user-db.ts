import { redirect } from "next/navigation";
import { requireUser } from "@/features/auth/session";
import { getSupabaseEnv } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";

/** Usuario verificado y cliente de base de datos con sus permisos (RLS). */
export async function userDb() {
  const user = await requireUser();
  const env = getSupabaseEnv();
  if (!env) redirect("/login");
  return { user, supabase: await createClient(env) };
}

/** Devuelve los datos o lanza: la pantalla de error evita fingir que se guardó. */
export function must<T>({ data, error }: { data: T; error: { message: string } | null }) {
  if (error) throw new Error(error.message);
  return data;
}
