"use server";

import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getSupabaseEnv, type SupabaseEnv } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import { requireRecovery, requireUser } from "./session";
import { loginSchema, newPasswordSchema, recoverySchema } from "./validation";

export type FormState = { error?: string; message?: string; email?: string };

const NOT_CONFIGURED = "La aplicación todavía no está conectada a Supabase.";
const TOO_MANY = "Demasiados intentos. Espera unos minutos y vuelve a probar.";
const UNAVAILABLE = "No se pudo completar. Comprueba tu conexión y vuelve a intentarlo.";

export async function signIn(_state: FormState, formData: FormData): Promise<FormState> {
  const email = String(formData.get("email") ?? "");
  const parsed = loginSchema.safeParse({ email, password: formData.get("password") });
  if (!parsed.success) return { error: parsed.error.issues[0].message, email };

  const env = getSupabaseEnv();
  if (!env) return { error: NOT_CONFIGURED, email };

  const supabase = await createClient(env);
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) {
    if (error.status === 429) return { error: TOO_MANY, email };
    if (error.code === "invalid_credentials") {
      return { error: "Correo o contraseña incorrectos.", email };
    }
    return { error: UNAVAILABLE, email };
  }

  revalidatePath("/", "layout");
  redirect("/inicio");
}

export async function requestPasswordReset(
  _state: FormState,
  formData: FormData,
): Promise<FormState> {
  const email = String(formData.get("email") ?? "");
  const parsed = recoverySchema.safeParse({ email });
  if (!parsed.success) return { error: parsed.error.issues[0].message, email };

  const env = getSupabaseEnv();
  if (!env) return { error: NOT_CONFIGURED, email };

  const supabase = await createClient(env);
  // La URL sale de la configuración, nunca de cabeceras de la petición.
  const { error } = await supabase.auth.resetPasswordForEmail(parsed.data.email, {
    redirectTo: new URL("/auth/confirm", env.siteUrl).toString(),
  });
  if (error) return { error: error.status === 429 ? TOO_MANY : UNAVAILABLE, email };

  // Mismo mensaje exista o no la cuenta.
  return { message: "Si existe una cuenta con ese correo, recibirás un enlace en unos minutos." };
}

/** Consume el enlace de correo. Solo por POST: abrir el enlace no lo gasta. */
export async function confirmEmailLink(formData: FormData) {
  const env = getSupabaseEnv();
  const code = String(formData.get("code") ?? "");
  const tokenHash = String(formData.get("token_hash") ?? "");
  const type = String(formData.get("type") ?? "");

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

  // Destinos fijos: no se acepta ninguna URL por parámetro.
  redirect(verified ? "/nueva-contrasena" : "/login?error=enlace");
}

/** Recuperación: no pide la contraseña actual, pero exige un enlace reciente. */
export async function resetPassword(_state: FormState, formData: FormData): Promise<FormState> {
  await requireRecovery();
  const parsed = parseNewPassword(formData);
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const env = getSupabaseEnv();
  if (!env) return { error: NOT_CONFIGURED };

  const supabase = await createClient(env);
  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) return { error: passwordError(error.code) };

  // Cierra todas las sesiones, incluida la abierta con el enlace.
  const { error: signOutError } = await supabase.auth.signOut({ scope: "global" });
  revalidatePath("/", "layout");
  redirect(signOutError ? "/login?aviso=cambiada-sin-cierre" : "/login?aviso=cambiada");
}

/** Cambio voluntario: exige la contraseña actual. */
export async function changePassword(_state: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();
  const current = String(formData.get("current") ?? "");
  if (!current) return { error: "Escribe tu contraseña actual." };
  const parsed = parseNewPassword(formData);
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const env = getSupabaseEnv();
  if (!env || !user.email) return { error: NOT_CONFIGURED };

  const check = await verifyPassword(env, user.email, current);
  if (check !== "ok") return { error: check };

  const supabase = await createClient(env);
  const { error } = await supabase.auth.updateUser({
    password: parsed.data.password,
    current_password: current,
  });
  if (error) return { error: passwordError(error.code) };

  // Cierra las sesiones abiertas en otros dispositivos.
  const { error: signOutError } = await supabase.auth.signOut({ scope: "others" });
  return {
    message: signOutError
      ? "Contraseña actualizada, pero no se pudieron cerrar las sesiones de otros dispositivos."
      : "Contraseña actualizada.",
  };
}

function parseNewPassword(formData: FormData) {
  return newPasswordSchema.safeParse({
    password: formData.get("password"),
    confirmation: formData.get("confirmation"),
  });
}

function passwordError(code: string | undefined) {
  if (code === "same_password") return "Elige una contraseña distinta.";
  if (code === "weak_password") return "Elige una contraseña más segura.";
  return UNAVAILABLE;
}

/** Comprueba la contraseña con un cliente aparte que no toca las cookies. */
async function verifyPassword(env: SupabaseEnv, email: string, password: string) {
  const probe = createSupabaseClient(env.url, env.publishableKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { error } = await probe.auth.signInWithPassword({ email, password });
  if (error) {
    if (error.status === 429) return TOO_MANY;
    return error.code === "invalid_credentials"
      ? "La contraseña actual no es correcta."
      : UNAVAILABLE;
  }
  await probe.auth.signOut({ scope: "local" });
  return "ok";
}
