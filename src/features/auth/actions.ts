"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getSupabaseEnv } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import { requireUser } from "./session";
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

export async function updatePassword(_state: FormState, formData: FormData): Promise<FormState> {
  await requireUser();
  const parsed = newPasswordSchema.safeParse({
    password: formData.get("password"),
    confirmation: formData.get("confirmation"),
  });
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const env = getSupabaseEnv();
  if (!env) return { error: NOT_CONFIGURED };

  const supabase = await createClient(env);
  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) {
    if (error.code === "same_password") return { error: "Elige una contraseña distinta." };
    if (error.code === "weak_password") return { error: "Elige una contraseña más segura." };
    return { error: UNAVAILABLE };
  }

  // Cierra las sesiones abiertas en otros dispositivos.
  const { error: signOutError } = await supabase.auth.signOut({ scope: "others" });
  return {
    message: signOutError
      ? "Contraseña actualizada, pero no se pudieron cerrar las otras sesiones."
      : "Contraseña actualizada.",
  };
}

export async function signOut() {
  const env = getSupabaseEnv();
  if (env) {
    const supabase = await createClient(env);
    // Solo este dispositivo. Borra las cookies locales aunque falle la red.
    await supabase.auth.signOut({ scope: "local" });
  }
  revalidatePath("/", "layout");
  redirect("/login");
}
