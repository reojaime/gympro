import { notFound } from "next/navigation";
import { z } from "zod";
import { must, userDb } from "@/lib/user-db";

export type RoutineExercise = {
  id: string;
  position: number;
  target_sets: number;
  target_reps_min: number;
  target_reps_max: number;
  target_weight_kg: number | null;
  target_rir: number | null;
  target_rpe: number | null;
  rest_seconds: number;
  notes: string;
  updated_at: string;
  exercises: { name: string } | null;
  custom_exercises: { name: string } | null;
};

export type RoutineDay = {
  id: string;
  name: string;
  position: number;
  routine_exercises: RoutineExercise[];
};

export type Routine = {
  id: string;
  name: string;
  notes: string;
  is_archived: boolean;
  updated_at: string;
  routine_days: RoutineDay[];
};

export type RoutineSummary = {
  id: string;
  name: string;
  is_archived: boolean;
  routine_days: { routine_exercises: { count: number }[] }[];
};

export const exerciseName = (item: RoutineExercise) =>
  item.exercises?.name ?? item.custom_exercises?.name ?? "Ejercicio";

export async function listRoutines() {
  const { supabase } = await userDb();
  return must(
    await supabase
      .from("routines")
      .select("id, name, is_archived, routine_days(routine_exercises(count))")
      .order("created_at", { ascending: false }),
  ) as unknown as RoutineSummary[];
}

/** Rutina propia con días y ejercicios en orden; si no existe, 404. */
export async function getRoutine(id: string): Promise<Routine> {
  if (!z.guid().safeParse(id).success) notFound();
  const { supabase } = await userDb();
  const routine = must(
    await supabase
      .from("routines")
      .select(
        `id, name, notes, is_archived, updated_at,
         routine_days(id, name, position,
           routine_exercises(id, position, target_sets, target_reps_min, target_reps_max,
             target_weight_kg, target_rir, target_rpe, rest_seconds, notes, updated_at,
             exercises(name), custom_exercises(name)))`,
      )
      .eq("id", id)
      .maybeSingle(),
  ) as unknown as Routine | null;
  if (!routine) notFound();

  const byPosition = (a: { position: number }, b: { position: number }) => a.position - b.position;
  routine.routine_days.sort(byPosition);
  for (const day of routine.routine_days) day.routine_exercises.sort(byPosition);
  return routine;
}
