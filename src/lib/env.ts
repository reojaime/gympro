import { z } from "zod";

const schema = z.object({
  url: z.url({ protocol: /^https?$/ }),
  publishableKey: z
    .string()
    .min(1)
    // Protección contra pegar por error una clave secreta en una variable pública.
    .refine((key) => !key.startsWith("sb_secret_") && !isServiceRoleJwt(key)),
  siteUrl: z.url({ protocol: /^https?$/ }),
});

function isServiceRoleJwt(key: string) {
  const payload = key.split(".")[1];
  if (!payload) return false;
  try {
    return JSON.parse(atob(payload.replace(/-/g, "+").replace(/_/g, "/"))).role === "service_role";
  } catch {
    return false;
  }
}

export type SupabaseEnv = z.infer<typeof schema>;

/** Devuelve null si la configuración falta o no es válida (la app falla cerrada). */
export function getSupabaseEnv(): SupabaseEnv | null {
  const result = schema.safeParse({
    url: process.env.NEXT_PUBLIC_SUPABASE_URL,
    publishableKey: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    siteUrl: process.env.NEXT_PUBLIC_SITE_URL,
  });
  return result.success ? result.data : null;
}
