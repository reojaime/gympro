"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { z } from "zod";
import { requireUser } from "@/features/auth/session";
import { THEME_COOKIE } from "@/lib/theme";
import { userDb } from "@/lib/user-db";

export type ProfileFormState = { error?: string; message?: string };

const displayName = z.string().trim().max(60, "El nombre es demasiado largo.");

export async function saveProfile(
  _state: ProfileFormState,
  formData: FormData,
): Promise<ProfileFormState> {
  const name = displayName.safeParse(formData.get("display_name"));
  if (!name.success) return { error: name.error.issues[0].message };

  const { supabase, user } = await userDb();
  const { data, error } = await supabase
    .from("profiles")
    .update({ display_name: name.data })
    .eq("id", user.id)
    .select("id");
  if (error || !data.length) return { error: "No se pudo guardar. Vuelve a intentarlo." };
  revalidatePath("/perfil");
  return { message: "Guardado." };
}

/** El tema se recuerda en este dispositivo. */
export async function setTheme(formData: FormData) {
  await requireUser();
  const theme = z.enum(["dark", "light"]).parse(formData.get("theme"));
  (await cookies()).set(THEME_COOKIE, theme, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
  });
  revalidatePath("/", "layout");
}
