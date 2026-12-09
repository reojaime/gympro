import type { LoadType } from "@/features/exercises/catalog";

export type Status = "active" | "paused" | "completed" | "cancelled";

export type Session = {
  id: string;
  name: string;
  status: Status;
  startedAt: string;
  endedAt: string | null;
  pausedAt: string | null;
  pausedSeconds: number;
  notes: string;
};

/** Ejercicio dentro de un entrenamiento (copia: no cambia la rutina). */
export type ExerciseRow = {
  id: string;
  /** Identificador estable del ejercicio, común o propio: une todo su historial. */
  exerciseId: string;
  name: string;
  loadType: LoadType;
  position: number;
  targetSets: number | null;
  repsMin: number | null;
  repsMax: number | null;
  targetWeight: number | null;
  targetRir: number | null;
  targetRpe: number | null;
  restSeconds: number;
  notes: string;
  version: number;
};

export type SetRow = {
  id: string;
  exerciseRowId: string;
  position: number;
  /** kg: carga levantada, lastre añadido o ayuda recibida según el tipo de ejercicio. */
  weight: number | null;
  reps: number | null;
  rir: number | null;
  rpe: number | null;
  warmup: boolean;
  completed: boolean;
  completedAt: string | null;
  restEndsAt: string | null;
  version: number;
};

export type Workout = { session: Session; exercises: ExerciseRow[]; sets: SetRow[] };

export type Best = {
  exercise: string;
  loadType: LoadType;
  weight: number;
  reps: number;
  at: string;
};

export type PastSet = {
  weight: number | null;
  reps: number;
  rir: number | null;
  rpe: number | null;
  warmup: boolean;
};

export type PastSession = {
  exercise: string;
  loadType: LoadType;
  sessionId: string;
  at: string;
  name: string;
  sessionNotes: string;
  notes: string;
  sets: PastSet[];
};

/** Memoria por ejercicio: mejores marcas por peso y últimas sesiones (la primera es la más reciente). */
export type History = { bests: Best[]; sessions: PastSession[] };
