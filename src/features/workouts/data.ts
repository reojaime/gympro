import { notFound } from "next/navigation";
import { z } from "zod";
import { must, userDb } from "@/lib/user-db";
import type { History, Session, Workout } from "./types";

const SESSION =
  "id, name, status, started_at, ended_at, paused_at, paused_seconds, notes";

type SessionRecord = {
  id: string;
  name: string;
  status: Session["status"];
  started_at: string;
  ended_at: string | null;
  paused_at: string | null;
  paused_seconds: number;
  notes: string;
};

const toSession = (row: SessionRecord): Session => ({
  id: row.id,
  name: row.name,
  status: row.status,
  startedAt: row.started_at,
  endedAt: row.ended_at,
  pausedAt: row.paused_at,
  pausedSeconds: row.paused_seconds,
  notes: row.notes,
});

/** El entrenamiento abierto (activo o en pausa), si lo hay. */
export async function getOpenSession() {
  const { supabase } = await userDb();
  const row = must(
    await supabase
      .from("workout_sessions")
      .select(SESSION)
      .in("status", ["active", "paused"])
      .maybeSingle(),
  ) as SessionRecord | null;
  return row ? toSession(row) : null;
}

type StartRoutine = {
  id: string;
  name: string;
  routine_days: {
    id: string;
    name: string;
    position: number;
    routine_exercises: {
      id: string;
      position: number;
      target_sets: number;
      target_reps_min: number;
      target_reps_max: number;
      exercises: { name: string } | null;
      custom_exercises: { name: string } | null;
    }[];
  }[];
};

/** Rutinas activas con sus días y ejercicios, para verlos antes de empezar. */
export async function listStartOptions() {
  const { supabase } = await userDb();
  const routines = must(
    await supabase
      .from("routines")
      .select(
        `id, name,
         routine_days(id, name, position,
           routine_exercises(id, position, target_sets, target_reps_min, target_reps_max,
             exercises(name), custom_exercises(name)))`,
      )
      .eq("is_archived", false)
      .order("created_at", { ascending: false }),
  ) as unknown as StartRoutine[];
  const byPosition = (a: { position: number }, b: { position: number }) => a.position - b.position;
  return routines.map((routine) => ({
    id: routine.id,
    name: routine.name,
    days: [...routine.routine_days].sort(byPosition).map((day) => ({
      id: day.id,
      name: day.name,
      exercises: [...day.routine_exercises].sort(byPosition).map((e) => ({
        id: e.id,
        name: e.exercises?.name ?? e.custom_exercises?.name ?? "Ejercicio",
        target: `${e.target_sets} × ${
          e.target_reps_min === e.target_reps_max
            ? e.target_reps_min
            : `${e.target_reps_min}–${e.target_reps_max}`
        }`,
      })),
    })),
  }));
}

export async function listCompleted(limit: number) {
  const { supabase } = await userDb();
  const rows = must(
    await supabase
      .from("workout_sessions")
      .select(SESSION)
      .eq("status", "completed")
      .order("started_at", { ascending: false })
      .limit(limit),
  ) as SessionRecord[];
  return rows.map(toSession);
}

export async function getWorkout(id: string): Promise<Workout> {
  if (!z.guid().safeParse(id).success) notFound();
  const { supabase } = await userDb();
  const row = must(
    await supabase
      .from("workout_sessions")
      .select(
        `${SESSION},
         session_exercises(id, exercise_id, custom_exercise_id, exercise_name, load_type, position,
           target_sets, target_reps_min, target_reps_max, target_weight_kg, target_rir, target_rpe,
           rest_seconds, notes, version,
           workout_sets(id, position, weight_kg, reps, rir, rpe, is_warmup, is_completed,
             completed_at, rest_ends_at, version))`,
      )
      .eq("id", id)
      .maybeSingle(),
  ) as unknown as (SessionRecord & { session_exercises: ExerciseRecord[] }) | null;
  if (!row) notFound();

  const exercises = [...row.session_exercises].sort((a, b) => a.position - b.position);
  return {
    session: toSession(row),
    exercises: exercises.map((e) => ({
      id: e.id,
      exerciseId: (e.exercise_id ?? e.custom_exercise_id)!,
      name: e.exercise_name,
      loadType: e.load_type,
      position: e.position,
      targetSets: e.target_sets,
      repsMin: e.target_reps_min,
      repsMax: e.target_reps_max,
      targetWeight: e.target_weight_kg,
      targetRir: e.target_rir,
      targetRpe: e.target_rpe,
      restSeconds: e.rest_seconds,
      notes: e.notes,
      version: e.version,
    })),
    sets: exercises.flatMap((e) =>
      [...e.workout_sets]
        .sort((a, b) => a.position - b.position)
        .map((s) => ({
          id: s.id,
          exerciseRowId: e.id,
          position: s.position,
          weight: s.weight_kg,
          reps: s.reps,
          rir: s.rir,
          rpe: s.rpe,
          warmup: s.is_warmup,
          completed: s.is_completed,
          completedAt: s.completed_at,
          restEndsAt: s.rest_ends_at,
          version: s.version,
        })),
    ),
  };
}

type ExerciseRecord = {
  id: string;
  exercise_id: string | null;
  custom_exercise_id: string | null;
  exercise_name: string;
  load_type: Workout["exercises"][number]["loadType"];
  position: number;
  target_sets: number | null;
  target_reps_min: number | null;
  target_reps_max: number | null;
  target_weight_kg: number | null;
  target_rir: number | null;
  target_rpe: number | null;
  rest_seconds: number;
  notes: string;
  version: number;
  workout_sets: {
    id: string;
    position: number;
    weight_kg: number | null;
    reps: number | null;
    rir: number | null;
    rpe: number | null;
    is_warmup: boolean;
    is_completed: boolean;
    completed_at: string | null;
    rest_ends_at: string | null;
    version: number;
  }[];
};

type HistoryRecord = {
  bests: { exercise: string; load_type: never; weight: number; reps: number; at: string }[];
  sessions: {
    exercise: string;
    load_type: never;
    session_id: string;
    at: string;
    name: string;
    session_notes: string;
    notes: string;
    sets: History["sessions"][number]["sets"];
  }[];
};

/** Memoria de unos ejercicios. `before` y `exclude` sirven para el resumen de una sesión. */
export async function getHistory(
  exerciseIds: string[],
  { exclude, before }: { exclude?: string; before?: string } = {},
): Promise<History> {
  if (!exerciseIds.length) return { bests: [], sessions: [] };
  const { supabase } = await userDb();
  const data = must(
    await supabase.rpc("exercise_history", {
      p_exercise_ids: [...new Set(exerciseIds)],
      p_exclude_session: exclude ?? null,
      p_before: before ?? null,
    }),
  ) as HistoryRecord;
  return {
    bests: data.bests.map(({ load_type, ...best }) => ({ ...best, loadType: load_type })),
    sessions: data.sessions.map(({ load_type, session_id, session_notes, ...past }) => ({
      ...past,
      loadType: load_type,
      sessionId: session_id,
      sessionNotes: session_notes,
    })),
  };
}
