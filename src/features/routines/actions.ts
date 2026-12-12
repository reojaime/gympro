"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { OTHER_ACCOUNT, OWNER_FIELD } from "@/features/auth/owner";
import { formDb, ownerDb } from "@/features/auth/owner-db";
import { must } from "@/lib/user-db";
import { moveItem, nameSchema, notesSchema, targetSchema } from "./validation";

export type RoutineFormState = { error?: string; message?: string };

const SAVE_FAILED = "No se pudo guardar. Comprueba tu conexión y vuelve a intentarlo.";

// Los permisos los impone la base de datos (RLS); aquí solo se valida el formato.
const guid = (formData: FormData, key: string) => z.guid().parse(formData.get(key));
const direction = (formData: FormData) => z.enum(["up", "down"]).parse(formData.get("direction"));
const stamp = (formData: FormData) => z.string().min(1).parse(formData.get("updated_at"));

const CHANGED = "Esto se ha cambiado desde otro dispositivo. Recarga la página antes de guardar.";

function refresh() {
  revalidatePath("/", "layout");
}

/** Lo que se iba a cambiar ya no existe: se muestra la versión actual con un aviso. */
function outdated(path: string): never {
  refresh();
  redirect(`${path}?aviso=cambiado`);
}

/** Errores de las funciones SQL que significan "otro dispositivo lo cambió". */
const isOutdated = (error: { message: string }) =>
  /(routine_not_found|day_not_found|order_mismatch)/.test(error.message);

export async function createRoutine(
  _state: RoutineFormState,
  formData: FormData,
): Promise<RoutineFormState> {
  const db = await ownerDb(formData.get(OWNER_FIELD));
  if (!db) return { error: OTHER_ACCOUNT };
  const id = guid(formData, "id");
  const name = nameSchema.safeParse(formData.get("name"));
  if (!name.success) return { error: name.error.issues[0].message };

  const { supabase } = db;
  const { error } = await supabase.rpc("create_routine", { p_id: id, p_name: name.data });
  if (error) return { error: SAVE_FAILED };
  refresh();
  redirect(`/rutinas/${id}`);
}

export async function updateRoutine(
  _state: RoutineFormState,
  formData: FormData,
): Promise<RoutineFormState> {
  const db = await ownerDb(formData.get(OWNER_FIELD));
  if (!db) return { error: OTHER_ACCOUNT };
  const id = guid(formData, "id");
  const name = nameSchema.safeParse(formData.get("name"));
  const notes = notesSchema.safeParse(formData.get("notes"));
  if (!name.success) return { error: name.error.issues[0].message };
  if (!notes.success) return { error: notes.error.issues[0].message };

  const { supabase } = db;
  const { data, error } = await supabase
    .from("routines")
    .update({ name: name.data, notes: notes.data })
    .eq("id", id)
    .eq("updated_at", stamp(formData))
    .select("id");
  if (error) return { error: SAVE_FAILED };
  if (!data.length) return { error: CHANGED };
  refresh();
  return { message: "Guardado." };
}

export async function setRoutineArchived(formData: FormData) {
  const { supabase } = await formDb(formData);
  const id = guid(formData, "id");
  const changed = must(
    await supabase
      .from("routines")
      .update({ is_archived: formData.get("archived") === "true" })
      .eq("id", id)
      .select("id"),
  )!;
  if (!changed.length) outdated("/rutinas");
  refresh();
  redirect("/rutinas");
}

/** El historial de entrenamientos se conserva: la base de datos solo lo desvincula. */
export async function deleteRoutine(formData: FormData) {
  const { supabase } = await formDb(formData);
  const id = guid(formData, "id");
  const deleted = must(await supabase.from("routines").delete().eq("id", id).select("id"))!;
  if (!deleted.length) outdated("/rutinas");
  refresh();
  redirect("/rutinas");
}

export async function duplicateRoutine(formData: FormData) {
  const { supabase } = await formDb(formData);
  const id = guid(formData, "id");
  const newId = guid(formData, "new_id");
  const { error } = await supabase.rpc("duplicate_routine", { p_routine_id: id, p_new_id: newId });
  if (error && isOutdated(error)) outdated("/rutinas");
  if (error) throw new Error(error.message);
  refresh();
  redirect(`/rutinas/${newId}`);
}

export async function addDay(formData: FormData) {
  const { supabase } = await formDb(formData);
  const routineId = guid(formData, "routine_id");
  const id = guid(formData, "id");
  const { error } = await supabase.rpc("add_routine_day", {
    p_routine_id: routineId,
    p_day_id: id,
  });
  if (error && isOutdated(error)) outdated("/rutinas");
  if (error) throw new Error(error.message);
  refresh();
}

export async function renameDay(formData: FormData) {
  const { supabase } = await formDb(formData);
  const routineId = guid(formData, "routine_id");
  const id = guid(formData, "id");
  const name = nameSchema.parse(formData.get("name"));
  const changed = must(
    await supabase.from("routine_days").update({ name }).eq("id", id).select("id"),
  )!;
  if (!changed.length) outdated(`/rutinas/${routineId}`);
  refresh();
}

export async function deleteDay(formData: FormData) {
  const { supabase } = await formDb(formData);
  const routineId = guid(formData, "routine_id");
  const id = guid(formData, "id");
  const deleted = must(await supabase.from("routine_days").delete().eq("id", id).select("id"))!;
  if (!deleted.length) outdated(`/rutinas/${routineId}`);
  refresh();
}

export async function moveDay(formData: FormData) {
  const { supabase } = await formDb(formData);
  const routineId = guid(formData, "routine_id");
  const id = guid(formData, "id");
  const days = must(
    await supabase.from("routine_days").select("id").eq("routine_id", routineId).order("position"),
  )!.map((day) => day.id as string);
  if (!days.includes(id)) outdated(`/rutinas/${routineId}`);
  const { error } = await supabase.rpc("reorder_routine_days", {
    p_routine_id: routineId,
    p_ids: moveItem(days, id, direction(formData)),
  });
  if (error && isOutdated(error)) outdated(`/rutinas/${routineId}`);
  if (error) throw new Error(error.message);
  refresh();
}

export async function addExercise(formData: FormData) {
  const { supabase } = await formDb(formData);
  const routineId = guid(formData, "routine_id");
  const itemId = guid(formData, "item_id");
  // item_id viene del formulario: un reintento no añade el ejercicio dos veces.
  const { error } = await supabase.rpc("add_routine_exercise", {
    p_item_id: itemId,
    p_day_id: guid(formData, "day_id"),
    p_exercise_id: guid(formData, "exercise_id"),
    p_custom: formData.get("custom") === "true",
  });
  if (error && isOutdated(error)) outdated(`/rutinas/${routineId}`);
  if (error) throw new Error(error.message);
  refresh();
  redirect(`/rutinas/${routineId}/ejercicios/${itemId}`);
}

export async function updateExercise(
  _state: RoutineFormState,
  formData: FormData,
): Promise<RoutineFormState> {
  const db = await ownerDb(formData.get(OWNER_FIELD));
  if (!db) return { error: OTHER_ACCOUNT };
  const routineId = guid(formData, "routine_id");
  const id = guid(formData, "id");
  const parsed = targetSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const { supabase } = db;
  const { data, error } = await supabase
    .from("routine_exercises")
    .update(parsed.data)
    .eq("id", id)
    .eq("updated_at", stamp(formData))
    .select("id");
  if (error) return { error: SAVE_FAILED };
  if (!data.length) return { error: CHANGED };
  refresh();
  redirect(`/rutinas/${routineId}`);
}

/**
 * Pone otro ejercicio en el mismo sitio. Series, repeticiones, RIR, RPE, descanso y notas
 * se quedan; el peso objetivo se borra porque era el del ejercicio anterior.
 */
export async function replaceExercise(formData: FormData) {
  const { supabase } = await formDb(formData);
  const routineId = guid(formData, "routine_id");
  const id = guid(formData, "id");
  const exerciseId = guid(formData, "exercise_id");
  const custom = formData.get("custom") === "true";
  const changed = must(
    await supabase
      .from("routine_exercises")
      .update({
        exercise_id: custom ? null : exerciseId,
        custom_exercise_id: custom ? exerciseId : null,
        target_weight_kg: null,
      })
      .eq("id", id)
      .select("id"),
  )!;
  if (!changed.length) outdated(`/rutinas/${routineId}`);
  refresh();
  redirect(`/rutinas/${routineId}/ejercicios/${id}`);
}

export async function removeExercise(formData: FormData) {
  const { supabase } = await formDb(formData);
  const routineId = guid(formData, "routine_id");
  const id = guid(formData, "id");
  const deleted = must(
    await supabase.from("routine_exercises").delete().eq("id", id).select("id"),
  )!;
  if (!deleted.length) outdated(`/rutinas/${routineId}`);
  refresh();
  redirect(`/rutinas/${routineId}`);
}

export async function moveExercise(formData: FormData) {
  const { supabase } = await formDb(formData);
  const routineId = guid(formData, "routine_id");
  const dayId = guid(formData, "day_id");
  const id = guid(formData, "id");
  const items = must(
    await supabase
      .from("routine_exercises")
      .select("id")
      .eq("routine_day_id", dayId)
      .order("position"),
  )!.map((item) => item.id as string);
  if (!items.includes(id)) outdated(`/rutinas/${routineId}`);
  const { error } = await supabase.rpc("reorder_routine_exercises", {
    p_day_id: dayId,
    p_ids: moveItem(items, id, direction(formData)),
  });
  if (error && isOutdated(error)) outdated(`/rutinas/${routineId}`);
  if (error) throw new Error(error.message);
  refresh();
}
