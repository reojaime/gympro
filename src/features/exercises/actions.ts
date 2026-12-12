"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { OTHER_ACCOUNT, OWNER_FIELD } from "@/features/auth/owner";
import { formDb, ownerDb } from "@/features/auth/owner-db";
import { must, userDb } from "@/lib/user-db";
import { SETUP_MAX } from "./catalog";
import { getSetups } from "./data";
import { exerciseSchema } from "./validation";

export type ExerciseFormState = { error?: string };

const id = z.guid();

export async function toggleFavorite(formData: FormData) {
  const { supabase, user } = await formDb(formData);
  const exerciseId = id.parse(formData.get("id"));
  const column = formData.get("custom") === "true" ? "custom_exercise_id" : "exercise_id";

  if (formData.get("favorite") === "true") {
    must(await supabase.from("exercise_favorites").delete().eq(column, exerciseId));
  } else {
    const { error } = await supabase
      .from("exercise_favorites")
      .insert({ user_id: user.id, [column]: exerciseId });
    // 23505: ya estaba marcado (doble toque).
    if (error && error.code !== "23505") throw new Error(error.message);
  }
  revalidatePath("/", "layout");
}

/** Para ponerse al día sin recargar (por si se cambiaron en otro dispositivo). */
export async function loadSetups(userId: string) {
  const { user } = await userDb();
  // Una pantalla que se quedó abierta no debe recibir los de otra cuenta.
  return user.id === userId ? getSetups() : null;
}

export type SetupResult = { ok: true; setup: string } | { ok: false; message: string };

/** Guarda los ajustes de una máquina para este ejercicio. Vacío significa quitarlos. */
export async function saveSetup(
  userId: string,
  exerciseId: string,
  text: string,
): Promise<SetupResult> {
  const { supabase, user } = await userDb();
  if (user.id !== userId) {
    return { ok: false, message: "Has entrado con otra cuenta. Recarga la página." };
  }
  const setup = text.trim();
  if (!id.safeParse(exerciseId).success || setup.length > SETUP_MAX) {
    return { ok: false, message: `Como máximo ${SETUP_MAX} letras.` };
  }
  const custom = must(
    await supabase.from("custom_exercises").select("id").eq("id", exerciseId).maybeSingle(),
  );
  const column = custom ? "custom_exercise_id" : "exercise_id";
  const { error } = setup
    ? await supabase
        .from("exercise_setups")
        .upsert({ user_id: user.id, [column]: exerciseId, setup }, { onConflict: `user_id,${column}` })
    : await supabase.from("exercise_setups").delete().eq(column, exerciseId);
  if (error) return { ok: false, message: "No se pudo guardar. Inténtalo de nuevo." };
  revalidatePath("/", "layout");
  return { ok: true, setup };
}

export async function saveExercise(
  _state: ExerciseFormState,
  formData: FormData,
): Promise<ExerciseFormState> {
  const db = await ownerDb(formData.get(OWNER_FIELD));
  if (!db) return { error: OTHER_ACCOUNT };
  const exerciseId = id.parse(formData.get("id"));
  const parsed = exerciseSchema.safeParse({
    name: formData.get("name"),
    primary_muscle: formData.get("primary_muscle"),
    secondary_muscles: formData.getAll("secondary_muscles"),
    equipment: formData.get("equipment"),
    load_type: formData.get("load_type"),
  });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const values = {
    ...parsed.data,
    secondary_muscles: parsed.data.secondary_muscles.filter(
      (muscle) => muscle !== parsed.data.primary_muscle,
    ),
  };

  const { supabase, user } = db;
  const result =
    formData.get("mode") === "edit"
      ? await supabase.from("custom_exercises").update(values).eq("id", exerciseId).select("id")
      : // upsert con el mismo id: reintentar no crea un duplicado.
        await supabase
          .from("custom_exercises")
          .upsert({ id: exerciseId, user_id: user.id, ...values })
          .select("id");
  if (result.error || !result.data.length) {
    return { error: "No se pudo guardar. Comprueba tu conexión y vuelve a intentarlo." };
  }
  revalidatePath("/", "layout");
  redirect("/ejercicios");
}

export async function setExerciseArchived(formData: FormData) {
  const { supabase } = await formDb(formData);
  const exerciseId = id.parse(formData.get("id"));
  const changed = must(
    await supabase
      .from("custom_exercises")
      .update({ is_archived: formData.get("archived") === "true" })
      .eq("id", exerciseId)
      .select("id"),
  )!;
  revalidatePath("/", "layout");
  redirect(changed.length ? "/ejercicios" : "/ejercicios?aviso=cambiado");
}
