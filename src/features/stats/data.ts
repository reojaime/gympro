// Lecturas del historial y las estadísticas. Todo pasa por userDb(): la base de
// datos solo devuelve filas de quien ha iniciado sesión (RLS).
import type { Equipment, LoadType, Muscle } from "@/features/exercises/catalog";
import { elapsedSeconds } from "@/features/workouts/records";
import { must, userDb } from "@/lib/user-db";
import type { ExportWorkout } from "./export";
import { instantRange, isId, type HistoryFilters } from "./filters";

export const PAGE_SIZE = 15;
/** Filas por petición al leerlo todo (el servidor corta en 1000). */
const CHUNK = 500;

type SetRecord = {
  position: number;
  weight_kg: number | null;
  reps: number | null;
  rir: number | null;
  rpe: number | null;
  is_warmup: boolean;
  is_completed: boolean;
};
const SETS = "workout_sets(position, weight_kg, reps, rir, rpe, is_warmup, is_completed)";

/** Series hechas, con los calentamientos primero. */
const doneSets = (sets: SetRecord[]) =>
  sets
    .filter((s) => s.is_completed && s.reps !== null)
    .sort((a, b) => Number(b.is_warmup) - Number(a.is_warmup) || a.position - b.position)
    .map((s) => ({
      weight: s.weight_kg,
      reps: s.reps!,
      rir: s.rir,
      rpe: s.rpe,
      warmup: s.is_warmup,
    }));

export type DoneSet = ReturnType<typeof doneSets>[number];

type TimesRecord = {
  started_at: string;
  ended_at: string | null;
  paused_at: string | null;
  paused_seconds: number;
};

const duration = (row: TimesRecord) =>
  elapsedSeconds(
    {
      id: "",
      name: "",
      notes: "",
      status: "completed",
      startedAt: row.started_at,
      endedAt: row.ended_at,
      pausedAt: row.paused_at,
      pausedSeconds: row.paused_seconds,
    },
    0,
  );

type WorkoutRecord = TimesRecord & {
  id: string;
  name: string;
  notes: string;
  session_exercises: {
    id: string;
    exercise_id: string | null;
    custom_exercise_id: string | null;
    exercise_name: string;
    primary_muscle: Muscle;
    load_type: LoadType;
    position: number;
    notes: string;
    workout_sets: SetRecord[];
  }[];
};

const WORKOUT = `id, name, started_at, ended_at, paused_at, paused_seconds, notes,
  session_exercises(id, exercise_id, custom_exercise_id, exercise_name, primary_muscle, load_type,
    position, notes, ${SETS})`;

export type DoneWorkout = Omit<ExportWorkout, "exercises"> & {
  id: string;
  exercises: (ExportWorkout["exercises"][number] & { rowId: string; exerciseId: string })[];
};

const toWorkout = (row: WorkoutRecord): DoneWorkout => ({
  id: row.id,
  name: row.name,
  startedAt: row.started_at,
  durationSeconds: duration(row),
  notes: row.notes,
  exercises: [...row.session_exercises]
    .sort((a, b) => a.position - b.position)
    .map((e) => ({
      rowId: e.id,
      exerciseId: (e.exercise_id ?? e.custom_exercise_id)!,
      name: e.exercise_name,
      loadType: e.load_type,
      muscle: e.primary_muscle,
      notes: e.notes,
      sets: doneSets(e.workout_sets),
    }))
    .filter((e) => e.sets.length > 0),
});

export type WorkoutQuery = {
  search?: string;
  exercise?: string;
  routine?: string;
  after?: string | null;
  before?: string | null;
  session?: string;
};

/** Entrenamientos terminados, del más reciente al más antiguo. */
async function selectWorkouts(query: WorkoutQuery, first: number, last: number) {
  const { supabase } = await userDb();
  let request = supabase
    .rpc(
      "history_sessions",
      { p_search: query.search || null, p_exercise: query.exercise || null },
      { count: "exact" },
    )
    .select(WORKOUT);
  if (query.session) request = request.eq("id", query.session);
  if (query.after) request = request.gte("started_at", query.after);
  if (query.before) request = request.lt("started_at", query.before);
  if (query.routine === "libre") {
    request = request.is("routine_id", null).eq("name", "Entrenamiento libre");
  } else if (query.routine) {
    request = request.eq("routine_id", query.routine);
  }
  return request.order("started_at", { ascending: false }).order("id").range(first, last);
}

export async function listHistory(filters: HistoryFilters, timeZone: string) {
  const first = (filters.page - 1) * PAGE_SIZE;
  const result = await selectWorkouts(
    { ...filters, ...instantRange(filters, timeZone) },
    first,
    first + PAGE_SIZE - 1,
  );
  // Pedir una página que ya no existe (por ejemplo tras borrar) no es un error.
  if (result.error?.code === "PGRST103") return { workouts: [], total: 0, records: [] };
  const workouts = (must(result) as unknown as WorkoutRecord[]).map(toWorkout);
  return {
    workouts,
    total: result.count ?? 0,
    records: workouts.length ? await listRecords({ sessions: workouts.map((w) => w.id) }) : [],
  };
}

/** Todos los que cumplan el filtro, por tandas. Solo para exportar. */
export async function listAllWorkouts(query: WorkoutQuery) {
  const all: DoneWorkout[] = [];
  for (let first = 0; ; first += CHUNK) {
    const result = await selectWorkouts(query, first, first + CHUNK - 1);
    if (result.error?.code === "PGRST103") return all;
    const rows = must(result) as unknown as WorkoutRecord[];
    all.push(...rows.map(toWorkout));
    if (rows.length < CHUNK) return all;
  }
}

export type PersonalRecord = {
  sessionId: string;
  at: string;
  sessionName: string;
  exerciseId: string;
  exerciseName: string;
  loadType: LoadType;
  kind: "weight" | "reps";
  weight: number;
  reps: number;
  /** Marca anterior: kg si kind es «weight», repeticiones si es «reps». */
  previous: number | null;
};

type RecordRecord = {
  session_id: string;
  started_at: string;
  session_name: string;
  exercise: string;
  exercise_name: string;
  load_type: LoadType;
  kind: "weight" | "reps";
  weight: number;
  reps: number;
  previous: number | null;
};

/** Récords logrados, los más recientes primero. */
export async function listRecords({
  sessions,
  exercise,
  limit = CHUNK,
}: { sessions?: string[]; exercise?: string; limit?: number } = {}): Promise<PersonalRecord[]> {
  const { supabase } = await userDb();
  let request = supabase.rpc("workout_records", { p_exercise: exercise ?? null }).select("*");
  if (sessions) request = request.in("session_id", sessions);
  const rows = must(
    await request
      .order("started_at", { ascending: false })
      .order("exercise_name")
      .order("weight", { ascending: false })
      // Con el mismo peso, primero el de peso y después el de repeticiones.
      .order("kind", { ascending: false })
      .limit(limit),
  ) as unknown as RecordRecord[];
  return rows.map((r) => ({
    sessionId: r.session_id,
    at: r.started_at,
    sessionName: r.session_name,
    exerciseId: r.exercise,
    exerciseName: r.exercise_name,
    loadType: r.load_type,
    kind: r.kind,
    weight: r.weight,
    reps: r.reps,
    previous: r.previous,
  }));
}

export type ExerciseMark = {
  exercise: string;
  exercise_name: string;
  load_type: LoadType;
  primary_muscle: Muscle;
  sessions: number;
  first_at: string;
  last_at: string;
  weight: number;
  reps: number;
  achieved_at: string;
  session_id: string;
};

/** Con un ejercicio, todas sus marcas por peso; sin él, las extremas de cada uno. */
export async function listMarks(exercise?: string) {
  const { supabase } = await userDb();
  return must(
    await supabase.rpc("exercise_marks", { p_exercise: exercise ?? null }),
  ) as ExerciseMark[];
}

export type SessionBrief = { id: string; name: string; startedAt: string; durationSeconds: number };

export async function listSessionsBetween(after: Date, before: Date): Promise<SessionBrief[]> {
  const { supabase } = await userDb();
  const rows = must(
    await supabase
      .from("workout_sessions")
      .select("id, name, started_at, ended_at, paused_at, paused_seconds")
      .eq("status", "completed")
      .gte("started_at", after.toISOString())
      .lt("started_at", before.toISOString())
      .order("started_at")
      .limit(CHUNK),
  ) as (TimesRecord & { id: string; name: string })[];
  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    startedAt: row.started_at,
    durationSeconds: duration(row),
  }));
}

/** Todas las rutinas, también las archivadas, para filtrar el historial. */
export async function listRoutineNames() {
  const { supabase } = await userDb();
  return must(
    await supabase.from("routines").select("id, name, is_archived").order("name"),
  ) as { id: string; name: string; is_archived: boolean }[];
}

export type ExerciseInfo = {
  name: string;
  primary_muscle: Muscle;
  equipment: Equipment;
  load_type: LoadType;
  is_archived: boolean;
};

/** Ficha de un ejercicio común o propio (también archivado). Null si no es visible. */
export async function getExerciseInfo(id: string): Promise<ExerciseInfo | null> {
  if (!isId(id)) return null;
  const { supabase } = await userDb();
  const columns = "name, primary_muscle, equipment, load_type";
  const [library, custom] = await Promise.all([
    supabase.from("exercises").select(columns).eq("id", id).maybeSingle(),
    supabase.from("custom_exercises").select(`${columns}, is_archived`).eq("id", id).maybeSingle(),
  ]);
  const common = must(library) as Omit<ExerciseInfo, "is_archived"> | null;
  return common ? { ...common, is_archived: false } : (must(custom) as ExerciseInfo | null);
}

export type ExerciseSession = {
  sessionId: string;
  at: string;
  sessionName: string;
  sessionNotes: string;
  loadType: LoadType;
  notes: string[];
  sets: DoneSet[];
};

type ExerciseSessionRecord = {
  id: string;
  load_type: LoadType;
  position: number;
  notes: string;
  workout_sessions: { id: string; name: string; started_at: string; notes: string };
  workout_sets: SetRecord[];
};

/** Todas las veces que se ha hecho un ejercicio, la más reciente primero. */
export async function listExerciseSessions(exercise: string): Promise<ExerciseSession[]> {
  if (!isId(exercise)) return [];
  const { supabase } = await userDb();
  const rows: ExerciseSessionRecord[] = [];
  for (let first = 0; ; first += CHUNK) {
    const chunk = must(
      await supabase
        .from("session_exercises")
        .select(
          `id, load_type, position, notes,
           workout_sessions!inner(id, name, started_at, notes, status), ${SETS}`,
        )
        .or(`exercise_id.eq.${exercise},custom_exercise_id.eq.${exercise}`)
        .eq("workout_sessions.status", "completed")
        .order("id")
        .range(first, first + CHUNK - 1),
    ) as unknown as ExerciseSessionRecord[];
    rows.push(...chunk);
    if (chunk.length < CHUNK) break;
  }

  // El mismo ejercicio puede aparecer dos veces en un entrenamiento: se junta.
  const grouped = new Map<string, ExerciseSession>();
  for (const row of rows.sort((a, b) => a.position - b.position)) {
    const sets = doneSets(row.workout_sets);
    if (!sets.length) continue;
    const session = row.workout_sessions;
    const key = `${session.id} ${row.load_type}`;
    const current = grouped.get(key) ?? {
      sessionId: session.id,
      at: session.started_at,
      sessionName: session.name,
      sessionNotes: session.notes,
      loadType: row.load_type,
      notes: [],
      sets: [],
    };
    if (row.notes) current.notes.push(row.notes);
    current.sets.push(...sets);
    grouped.set(key, current);
  }
  return [...grouped.values()].sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
}
