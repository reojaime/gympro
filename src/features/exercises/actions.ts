"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { must, userDb } from "@/lib/user-db";
import { exerciseSchema } from "./validation";

export type ExerciseFormState = { error?: string };

const id = z.guid();

export async function toggleFavorite(formData: FormData) {
  const exerciseId = id.parse(formData.get("id"));
  const column = formData.get("custom") === "true" ? "custom_exercise_id" : "exercise_id";
  const { supabase, user } = await userDb();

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

export async function saveExercise(
  _state: ExerciseFormState,
  formData: FormData,
): Promise<ExerciseFormState> {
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

  const { supabase, user } = await userDb();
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
  const exerciseId = id.parse(formData.get("id"));
  const { supabase } = await userDb();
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
