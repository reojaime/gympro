"use server";

import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getSupabaseEnv, type SupabaseEnv } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import { accountCookieOptions, ACCOUNT_COOKIE, newAccountMark } from "./account-mark";
import { OTHER_ACCOUNT, OWNER_FIELD } from "./owner";
import { EMAIL_RECOVERY_ENABLED } from "./recovery";
import { DELETED_COOKIE } from "./deleted";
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
  const { data, error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) {
    if (error.status === 429) return { error: TOO_MANY, email };
    if (error.code === "invalid_credentials") {
      return { error: "Correo o contraseña incorrectos.", email };
    }
    return { error: UNAVAILABLE, email };
  }

  await markAccount(data?.user?.id);
  revalidatePath("/", "layout");
  redirect("/inicio");
}

export async function requestPasswordReset(
  _state: FormState,
  formData: FormData,
): Promise<FormState> {
  if (!EMAIL_RECOVERY_ENABLED) return { error: "La recuperación por correo está desactivada." };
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
  if (!EMAIL_RECOVERY_ENABLED) redirect("/login");
  const env = getSupabaseEnv();
  const code = String(formData.get("code") ?? "");

  // Solo PKCE: exige la cookie creada en este navegador al pedir la recuperación.
  let verified = false;
  if (env && code) {
    const supabase = await createClient(env);
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    verified = !error;
    if (verified) await markAccount(data?.user?.id);
  }

  // Destinos fijos: no se acepta ninguna URL por parámetro.
  redirect(verified ? "/nueva-contrasena" : "/login?error=enlace");
}

/** Recuperación: no pide la contraseña actual, pero exige un enlace reciente. */
export async function resetPassword(_state: FormState, formData: FormData): Promise<FormState> {
  await requireRecovery();
  if ((await requireUser()).id !== formData.get(OWNER_FIELD)) return { error: OTHER_ACCOUNT };
  const parsed = parseNewPassword(formData);
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const env = getSupabaseEnv();
  if (!env) return { error: NOT_CONFIGURED };

  const supabase = await createClient(env);
  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) return { error: passwordError(error.code) };

  // Cierra todas las sesiones, incluida la abierta con el enlace.
  const { error: signOutError } = await supabase.auth.signOut({ scope: "global" });
  await markAccount("");
  revalidatePath("/", "layout");
  redirect(signOutError ? "/login?aviso=cambiada-sin-cierre" : "/login?aviso=cambiada");
}

/** Cambio voluntario: exige la contraseña actual. */
export async function changePassword(_state: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();
  if (user.id !== formData.get(OWNER_FIELD)) return { error: OTHER_ACCOUNT };
  const current = String(formData.get("current") ?? "");
  if (!current) return { error: "Escribe tu contraseña actual." };
  const parsed = parseNewPassword(formData);
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const env = getSupabaseEnv();
  if (!env || !user.email) return { error: NOT_CONFIGURED };

  const check = await signInApart(env, user.email, current);
  if ("error" in check) return { error: check.error };
  await check.probe.auth.signOut({ scope: "local" });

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

/** Elimina la cuenta y todos sus datos. La base de datos exige la contraseña reciente. */
export async function deleteAccount(_state: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();
  if (user.id !== formData.get(OWNER_FIELD)) return { error: OTHER_ACCOUNT };
  if (formData.get("confirm") !== "si") return { error: "Marca la casilla para confirmar." };
  const password = String(formData.get("password") ?? "");
  if (!password) return { error: "Escribe tu contraseña actual." };

  const env = getSupabaseEnv();
  if (!env || !user.email) return { error: NOT_CONFIGURED };

  const check = await signInApart(env, user.email, password);
  if ("error" in check) return { error: check.error };

  const { error } = await check.probe.rpc("delete_my_account");
  if (error) {
    await check.probe.auth.signOut({ scope: "local" });
    return { error: UNAVAILABLE };
  }

  const supabase = await createClient(env);
  await supabase.auth.signOut({ scope: "local" });
  await markAccount("");
  // La pantalla de acceso borrará lo que quede de esta cuenta en este dispositivo.
  (await cookies()).set(DELETED_COOKIE, user.id, {
    httpOnly: true,
    sameSite: "strict",
    secure: process.env.NODE_ENV === "production",
    path: "/login",
    maxAge: 300,
  });
  revalidatePath("/", "layout");
  redirect("/login?aviso=eliminada");
}

/** Apunta de quién es desde ahora la sesión de este navegador ("" si de nadie). */
async function markAccount(userId: string | undefined) {
  if (userId === undefined) return;
  const mark = userId ? newAccountMark(userId) : "";
  (await cookies()).set(ACCOUNT_COOKIE, mark, accountCookieOptions);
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
async function signInApart(env: SupabaseEnv, email: string, password: string) {
  const probe = createSupabaseClient(env.url, env.publishableKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { error } = await probe.auth.signInWithPassword({ email, password });
  if (!error) return { probe };
  if (error.status === 429) return { error: TOO_MANY };
  return {
    error:
      error.code === "invalid_credentials" ? "La contraseña actual no es correcta." : UNAVAILABLE,
  };
}
