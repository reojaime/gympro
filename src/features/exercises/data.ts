import { must, userDb } from "@/lib/user-db";
import type { Exercise } from "./catalog";

const COLUMNS = "id, name, primary_muscle, secondary_muscles, equipment, load_type";
type Row = Omit<Exercise, "custom" | "favorite">;

/** Biblioteca común más los ejercicios propios sin archivar. */
export async function listExercises(): Promise<Exercise[]> {
  const { supabase } = await userDb();
  const [library, custom, favorites] = await Promise.all([
    supabase.from("exercises").select(COLUMNS),
    supabase.from("custom_exercises").select(COLUMNS).eq("is_archived", false),
    supabase.from("exercise_favorites").select("exercise_id, custom_exercise_id"),
  ]);
  const marked = new Set(
    must(favorites)!.map((row) => row.exercise_id ?? row.custom_exercise_id),
  );
  const toExercise = (isCustom: boolean) => (row: Row) => ({
    ...row,
    custom: isCustom,
    favorite: marked.has(row.id),
  });
  return [
    ...(must(library) as Row[]).map(toExercise(false)),
    ...(must(custom) as Row[]).map(toExercise(true)),
  ];
}

/**
 * Los ajustes de máquina guardados, por identificador de ejercicio. Son un añadido:
 * si no se pueden leer se entrena igual. En ese caso devuelve null, que no es lo
 * mismo que no tener ninguno.
 */
export async function getSetups(): Promise<Record<string, string> | null> {
  const { supabase } = await userDb();
  try {
    const { data, error } = await supabase
      .from("exercise_setups")
      .select("exercise_id, custom_exercise_id, setup");
    if (error) return null;
    return Object.fromEntries(
      data.map((row) => [(row.exercise_id ?? row.custom_exercise_id) as string, row.setup as string]),
    );
  } catch {
    return null;
  }
}

export async function listArchivedExercises() {
  const { supabase } = await userDb();
  return must(
    await supabase.from("custom_exercises").select("id, name").eq("is_archived", true).order("name"),
  )!;
}

export async function getCustomExercise(id: string) {
  const { supabase } = await userDb();
  return must(
    await supabase
      .from("custom_exercises")
      .select(`${COLUMNS}, is_archived`)
      .eq("id", id)
      .maybeSingle(),
  ) as (Row & { is_archived: boolean }) | null;
}
