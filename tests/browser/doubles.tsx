// Sustituye, solo en estas pruebas, a Next.js y a las acciones del servidor. El
// «servidor» vive en el propio navegador y sobrevive a una recarga. Datos inventados.
import type { AnchorHTMLAttributes } from "react";
import { applyQueue, type Change } from "@/features/workouts/queue";
import type { Status, Workout } from "@/features/workouts/types";

export default function Link(props: AnchorHTMLAttributes<HTMLAnchorElement>) {
  return <a {...props} />;
}
export const usePathname = () => "/entrenar";
export const useRouter = () => ({ push() {}, replace() {}, refresh() {} });

const KEY = "prueba:servidor";
export const readServer = () => JSON.parse(localStorage.getItem(KEY) ?? "null") as Workout | null;
export const writeServer = (workout: Workout) => localStorage.setItem(KEY, JSON.stringify(workout));

/** Lo que tarda en contestar, y que sin conexión no contesta. */
async function answer() {
  if (!navigator.onLine) throw new TypeError("Failed to fetch");
  await new Promise((resolve) => setTimeout(resolve, 30));
  return readServer()!;
}

export const loadWorkout = answer;

export async function saveChange(_user: string, _session: string, change: Change) {
  const saved = await answer();
  const version = change.base + 1;
  const next = applyQueue(saved, [change]);
  writeServer({ ...next, sets: next.sets.map((s) => (s.id === change.id ? { ...s, version } : s)) });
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
