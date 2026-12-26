// Sustituye, solo en estas pruebas, a Next.js y a las acciones del servidor. El
// «servidor» vive en el propio navegador y sobrevive a una recarga. Datos inventados.
import type { AnchorHTMLAttributes } from "react";
import type { Change } from "@/features/workouts/queue";
import type { SetRow, Status, Workout } from "@/features/workouts/types";

export default function Link(props: AnchorHTMLAttributes<HTMLAnchorElement>) {
  return <a {...props} />;
}
export const usePathname = () => "/entrenar";
export const useRouter = () => ({ push() {}, replace() {}, refresh() {} });

const KEY = "prueba:servidor";
export const readServer = () => JSON.parse(localStorage.getItem(KEY) ?? "null") as Workout | null;
export const writeServer = (workout: Workout) => localStorage.setItem(KEY, JSON.stringify(workout));
/** Cambios aplicados, en orden, como [fila, operación]. */
const APPLIED = "prueba:aplicados";

/** Lo que tarda en contestar, y que sin conexión no contesta. */
async function answer() {
  if (!navigator.onLine) throw new TypeError("Failed to fetch");
  await new Promise((resolve) => setTimeout(resolve, 30));
  return readServer()!;
}

export const loadWorkout = answer;

/** La serie, a partir de los datos que viajan y no de la copia que el cambio lleva para la pantalla. */
function received({ kind, id, data }: Change, { sets }: Workout, version: number): SetRow {
  if (kind !== "set") throw new Error(`Este servidor de mentira no sabe guardar: ${kind}`);
  const d = data as Record<"weight_kg" | "reps" | "rir" | "rpe", number | null> &
    Record<"is_warmup" | "is_completed", boolean> &
    Record<"completed_at" | "rest_ends_at", string | null> & { session_exercise_id: string };
  const old = sets.find((s) => s.id === id);
  return {
    id,
    exerciseRowId: old?.exerciseRowId ?? d.session_exercise_id,
    position: old?.position ?? Math.max(-1, ...sets.map((s) => s.position)) + 1,
    weight: d.weight_kg,
    reps: d.reps,
    rir: d.rir,
    rpe: d.rpe,
    warmup: d.is_warmup,
    completed: d.is_completed,
    completedAt: d.completed_at,
    restEndsAt: d.rest_ends_at,
    version,
  };
}

export async function saveChange(_user: string, _session: string, change: Change) {
  const saved = await answer();
  // Como `apply_workout_change`: un reintento no se aplica dos veces, y sobre una versión
  // ajena no se escribe, salvo que la dejara un envío suyo que se quedó sin respuesta.
  const applied = JSON.parse(localStorage.getItem(APPLIED) ?? "[]") as [string, string][];
  const op = applied.findLast(([id]) => id === change.id)?.[1];
  const current = saved.sets.find((s) => s.id === change.id)?.version ?? 0;
  if (op === change.op) return { result: "ok" as const, version: current };
  if (current !== change.base && !(op && change.prior.includes(op))) {
    return { result: "conflict" as const, reason: "changed" };
  }
  localStorage.setItem(APPLIED, JSON.stringify([...applied, [change.id, change.op]]));
  const version = current + 1;
  writeServer({ ...saved, sets: [...saved.sets.filter((s) => s.id !== change.id), received(change, saved, version)] });
  return { result: "ok" as const, version };
}

export async function setWorkoutStatus(_user: string, _session: string, status: Status) {
  const saved = await answer();
  const { pausedAt, pausedSeconds } = saved.session;
  writeServer({
    ...saved,
    session: {
      ...saved.session,
      status,
      pausedAt: status === "paused" ? new Date().toISOString() : null,
      pausedSeconds: pausedAt ? pausedSeconds + 1 : pausedSeconds,
    },
  });
  return { ok: true as const };
}

export const loadExerciseHistory = async () => ({ bests: [], sessions: [] });
export const loadSetups = async () => ({});
export const saveSetup = async () => ({ ok: true as const, setup: "" });
