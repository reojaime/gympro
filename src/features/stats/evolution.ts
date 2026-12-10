// Puntos de los gráficos de un ejercicio. Funciones puras: un punto por
// entrenamiento real, nunca intermedios inventados.
import type { Equipment, LoadType } from "@/features/exercises/catalog";
import { formatNumber } from "@/features/workouts/records";

export type StatSet = { weight: number | null; reps: number; warmup: boolean };
export type StatSession = { sessionId: string; at: string; sets: StatSet[] };

export type Metric = "weight" | "reps" | "repsAtWeight" | "oneRm";

/** `weight` y `reps` son los de la serie de la que sale el valor. */
export type Point = { sessionId: string; at: string; value: number; weight: number; reps: number };

/** Con más repeticiones la fórmula se aleja demasiado de la realidad. */
const ONE_RM_MAX_REPS = 10;

/** Estimación de Epley. No es una marca: nadie ha levantado ese peso. */
export function estimatedOneRm(weight: number, reps: number) {
  if (weight <= 0 || reps < 1 || reps > ONE_RM_MAX_REPS) return null;
  return reps === 1 ? weight : Math.round(weight * (1 + reps / 30) * 10) / 10;
}

/** Solo donde el peso apuntado es la carga real que se mueve. */
export function supportsOneRm(loadType: LoadType, equipment: Equipment) {
  return loadType === "external" && ["barbell", "dumbbell", "machine", "cable"].includes(equipment);
}

/** Series de trabajo con peso conocido (con peso corporal, vacío es sin lastre). */
function workSets(session: StatSession, loadType: LoadType) {
  return session.sets
    .filter((set) => !set.warmup && (set.weight !== null || loadType === "bodyweight"))
    .map((set) => ({ weight: set.weight ?? 0, reps: set.reps }));
}

export function weightsUsed(sessions: StatSession[], loadType: LoadType) {
  const all = sessions.flatMap((session) => workSets(session, loadType).map((set) => set.weight));
  return [...new Set(all)].sort((a, b) => b - a);
}

export function points(
  sessions: StatSession[],
  loadType: LoadType,
  metric: Metric,
  atWeight?: number,
): Point[] {
  // En asistidos, a igualdad de todo lo demás, menos ayuda es mejor.
  const harder = (a: number, b: number) => (loadType === "assisted" ? a - b : b - a);
  return sessions
    .flatMap((session) => {
      let candidates = workSets(session, loadType).map((set) => ({
        ...set,
        value: metric === "weight" ? set.weight : set.reps,
      }));
      if (metric === "repsAtWeight") {
        candidates = candidates.filter((set) => set.weight === atWeight);
      }
      if (metric === "oneRm") {
        candidates = candidates.flatMap((set) => {
          const value = estimatedOneRm(set.weight, set.reps);
          return value === null ? [] : [{ ...set, value }];
        });
      }
      candidates.sort((a, b) =>
        metric === "weight"
          ? harder(a.weight, b.weight) || b.reps - a.reps
          : b.value - a.value || harder(a.weight, b.weight),
      );
      const best = candidates[0];
      return best ? [{ sessionId: session.sessionId, at: session.at, ...best }] : [];
    })
    .sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
}

/** Con peso corporal, si casi siempre es sin lastre lo que importa son las repeticiones. */
export function defaultMetric(sessions: StatSession[], loadType: LoadType): Metric {
  if (loadType !== "bodyweight") return "weight";
  const ballasted = points(sessions, loadType, "weight").filter((point) => point.weight > 0);
  return ballasted.length * 2 > sessions.length ? "weight" : "reps";
}

/** Marcas del eje vertical: saltos redondos que abarcan de `min` a `max`. */
export function ticks(min: number, max: number, whole: boolean) {
  const span = max - min || Math.max(max * 0.1, 2);
  const raw = span / 3;
  const power = 10 ** Math.floor(Math.log10(raw));
  let step = [1, 2, 2.5, 5, 10].map((n) => n * power).find((n) => n >= raw)!;
  if (whole) step = Math.max(1, Math.ceil(step));
  let low = Math.floor(min / step) * step;
  let high = Math.ceil(max / step) * step;
  if (low === high) {
    low -= step;
    high += step;
  }
  low = Math.max(0, low);
  const count = Math.round((high - low) / step);
  return Array.from({ length: count + 1 }, (_, i) => Math.round((low + i * step) * 1000) / 1000);
}

/** Qué marca había antes de un récord. */
export function previousText(record: {
  kind: "weight" | "reps";
  loadType: LoadType;
  previous: number | null;
}) {
  const { kind, loadType, previous } = record;
  if (previous === null) return "";
  if (kind === "reps") return `antes ${previous} reps`;
  if (loadType === "bodyweight" && previous === 0) return "antes sin lastre";
  return `antes ${formatNumber(previous)} kg${loadType === "assisted" ? " de ayuda" : ""}`;
}

/** Puntos de los últimos `months` meses; con null, todos. */
export function since(list: Point[], months: number | null, now: Date) {
  if (months === null) return list;
  const from = new Date(now);
  from.setUTCMonth(from.getUTCMonth() - months);
  return list.filter((point) => Date.parse(point.at) >= from.getTime());
}
