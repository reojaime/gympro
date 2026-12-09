"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { must, userDb } from "@/lib/user-db";
import { moveItem, nameSchema, notesSchema, targetSchema } from "./validation";

export type RoutineFormState = { error?: string; message?: string };

const SAVE_FAILED = "No se pudo guardar. Comprueba tu conexión y vuelve a intentarlo.";

// Los permisos los impone la base de datos (RLS); aquí solo se valida el formato.
const guid = (formData: FormData, key: string) => z.guid().parse(formData.get(key));
const direction = (formData: FormData) => z.enum(["up", "down"]).parse(formData.get("direction"));

function refresh() {
  revalidatePath("/rutinas", "layout");
}

export async function createRoutine(
  _state: RoutineFormState,
  formData: FormData,
): Promise<RoutineFormState> {
  const id = guid(formData, "id");
  const name = nameSchema.safeParse(formData.get("name"));
  if (!name.success) return { error: name.error.issues[0].message };

  const { supabase, user } = await userDb();
  const { error } = await supabase.from("routines").insert({ id, user_id: user.id, name: name.data });
  // 23505: el mismo formulario ya se había guardado.
  if (error && error.code !== "23505") return { error: SAVE_FAILED };
  if (!error) {
    must(
      await supabase
        .from("routine_days")
        .insert({ user_id: user.id, routine_id: id, name: "Día 1", position: 0 }),
    );
  }
  refresh();
  redirect(`/rutinas/${id}`);
}

export async function updateRoutine(
  _state: RoutineFormState,
  formData: FormData,
): Promise<RoutineFormState> {
  const id = guid(formData, "id");
  const name = nameSchema.safeParse(formData.get("name"));
  const notes = notesSchema.safeParse(formData.get("notes"));
  if (!name.success) return { error: name.error.issues[0].message };
  if (!notes.success) return { error: notes.error.issues[0].message };

  const { supabase } = await userDb();
  const { data, error } = await supabase
    .from("routines")
    .update({ name: name.data, notes: notes.data })
    .eq("id", id)
    .select("id");
  if (error || !data.length) return { error: SAVE_FAILED };
  refresh();
  return { message: "Guardado." };
}

export async function setRoutineArchived(formData: FormData) {
  const id = guid(formData, "id");
  const { supabase } = await userDb();
  must(
    await supabase
      .from("routines")
      .update({ is_archived: formData.get("archived") === "true" })
      .eq("id", id),
  );
  refresh();
  redirect("/rutinas");
}

/** El historial de entrenamientos se conserva: la base de datos solo lo desvincula. */
export async function deleteRoutine(formData: FormData) {
  const id = guid(formData, "id");
  const { supabase } = await userDb();
  must(await supabase.from("routines").delete().eq("id", id));
  refresh();
  redirect("/rutinas");
}

export async function duplicateRoutine(formData: FormData) {
  const id = guid(formData, "id");
  const newId = guid(formData, "new_id");
  const { supabase } = await userDb();
  must(await supabase.rpc("duplicate_routine", { p_routine_id: id, p_new_id: newId }));
  refresh();
  redirect(`/rutinas/${newId}`);
}

async function nextPosition(table: "routine_days" | "routine_exercises", parent: string, id: string) {
  const { supabase } = await userDb();
  const last = must(
    await supabase
      .from(table)
      .select("position")
      .eq(parent, id)
      .order("position", { ascending: false })
      .limit(1),
  )!;
  return last.length ? last[0].position + 1 : 0;
}

export async function addDay(formData: FormData) {
  const routineId = guid(formData, "routine_id");
  const id = guid(formData, "id");
  const { supabase, user } = await userDb();
  const position = await nextPosition("routine_days", "routine_id", routineId);
  const { error } = await supabase
    .from("routine_days")
    .insert({ id, user_id: user.id, routine_id: routineId, name: `Día ${position + 1}`, position });
  if (error && error.code !== "23505") throw new Error(error.message);
  refresh();
}

export async function renameDay(formData: FormData) {
  const id = guid(formData, "id");
  const name = nameSchema.parse(formData.get("name"));
  const { supabase } = await userDb();
  must(await supabase.from("routine_days").update({ name }).eq("id", id));
  refresh();
}

export async function deleteDay(formData: FormData) {
  const id = guid(formData, "id");
  const { supabase } = await userDb();
  must(await supabase.from("routine_days").delete().eq("id", id));
  refresh();
}

export async function moveDay(formData: FormData) {
  const routineId = guid(formData, "routine_id");
  const id = guid(formData, "id");
  const { supabase } = await userDb();
  const days = must(
    await supabase.from("routine_days").select("id").eq("routine_id", routineId).order("position"),
  )!;
  const ids = moveItem(days.map((day) => day.id as string), id, direction(formData));
  must(await supabase.rpc("reorder_routine_days", { p_routine_id: routineId, p_ids: ids }));
  refresh();
}

export async function addExercise(formData: FormData) {
  const routineId = guid(formData, "routine_id");
  const dayId = guid(formData, "day_id");
  const column = formData.get("custom") === "true" ? "custom_exercise_id" : "exercise_id";
  const exerciseId = guid(formData, "exercise_id");
  const { supabase, user } = await userDb();
  const position = await nextPosition("routine_exercises", "routine_day_id", dayId);
  const created = must(
    await supabase
      .from("routine_exercises")
      .insert({
        user_id: user.id,
        routine_day_id: dayId,
        [column]: exerciseId,
        position,
        target_sets: 3,
        target_reps_min: 8,
        target_reps_max: 12,
      })
      .select("id")
      .single(),
  )!;
  refresh();
  redirect(`/rutinas/${routineId}/ejercicios/${created.id}`);
}

export async function updateExercise(
  _state: RoutineFormState,
  formData: FormData,
): Promise<RoutineFormState> {
  const routineId = guid(formData, "routine_id");
  const id = guid(formData, "id");
  const parsed = targetSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const { supabase } = await userDb();
  const { data, error } = await supabase
    .from("routine_exercises")
    .update(parsed.data)
    .eq("id", id)
    .select("id");
  if (error || !data.length) return { error: SAVE_FAILED };
  refresh();
  redirect(`/rutinas/${routineId}`);
}

export async function removeExercise(formData: FormData) {
  const routineId = guid(formData, "routine_id");
  const id = guid(formData, "id");
  const { supabase } = await userDb();
  must(await supabase.from("routine_exercises").delete().eq("id", id));
  refresh();
  redirect(`/rutinas/${routineId}`);
}

export async function moveExercise(formData: FormData) {
  const dayId = guid(formData, "day_id");
  const id = guid(formData, "id");
  const { supabase } = await userDb();
  const items = must(
    await supabase
      .from("routine_exercises")
      .select("id")
      .eq("routine_day_id", dayId)
      .order("position"),
  )!;
  const ids = moveItem(items.map((item) => item.id as string), id, direction(formData));
  must(await supabase.rpc("reorder_routine_exercises", { p_day_id: dayId, p_ids: ids }));
  refresh();
}
