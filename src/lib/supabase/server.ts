import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import type { SupabaseEnv } from "@/lib/env";
import { cookieOptions } from "./cookies";

/** Cliente con la sesión del usuario (RLS activo). Crear uno por petición. */
export async function createClient(env: SupabaseEnv) {
  const cookieStore = await cookies();

  return createServerClient(env.url, env.publishableKey, {
    cookieOptions,
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) {
            cookieStore.set(name, value, options);
          }
        } catch {
          // Los Server Components no pueden escribir cookies; de renovar la
          // sesión se encarga src/proxy.ts.
        }
      },
    },
  });
}
