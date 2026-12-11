// Récords y comparaciones. Funciones puras. No existe ninguna métrica de volumen.
import type { LoadType } from "@/features/exercises/catalog";
import type { ExerciseRow, History, PastSet, Session, SetRow } from "./types";

/** Mejor número de repeticiones logrado con un peso. */
export type Mark = { weight: number; reps: number; at?: string };
export type RecordKind = "weight" | "reps";

export function historyOf(history: History, exercise: Pick<ExerciseRow, "exerciseId" | "loadType">) {
  const same = (item: { exercise: string; loadType: LoadType }) =>
    item.exercise === exercise.exerciseId && item.loadType === exercise.loadType;
  return { bests: history.bests.filter(same), sessions: history.sessions.filter(same) };
}

export const formatNumber = (value: number) =>
  value.toLocaleString("es-ES", { maximumFractionDigits: 3, useGrouping: false });

/** "62,5" o "62.5" → 62.5. Vacío → null. Texto no válido → undefined. */
export function parseNumber(text: string, { min = 0, max = 1000, whole = false } = {}) {
  const clean = text.trim().replace(",", ".");
  if (clean === "") return null;
  if (!(whole ? /^\d+$/ : /^\d+(\.\d{0,3})?$/).test(clean)) return undefined;
  const value = Number(clean);
  return value >= min && value <= max ? value : undefined;
}

/**
 * Qué guardar mientras se escribe. Si lo escrito no vale, se guarda lo que había
 * antes (`before`) y no el trozo que sí valía: «1» cuando se escribe «11».
 */
export function typedNumber(
  text: string,
  before: number | null,
  limits: { min?: number; max?: number; whole?: boolean } = {},
): { value: number | null; problem: string } {
  const value = parseNumber(text, limits);
  if (value !== undefined) return { value, problem: "" };

  const { min = 0, max = 1000, whole = false } = limits;
  const clean = text.trim().replace(",", ".");
  const number = Number(clean);
  let reason = "escribe solo un número";
  if (/^\d+(\.\d*)?$/.test(clean)) {
    if (number > max) reason = `el máximo es ${max}`;
    else if (number < min) reason = `el mínimo es ${min}`;
    else if (whole) reason = "tiene que ser un número entero";
    else reason = "como mucho tres decimales";
  }
  return { value: before, problem: `No se guarda: ${reason}.` };
}

const EDITABLE = [
  "targetSets",
  "repsMin",
  "repsMax",
  "targetWeight",
  "targetRir",
  "targetRpe",
  "restSeconds",
  "notes",
] as const;

/** Si en las opciones de un ejercicio hay algo escrito que aún no se ha guardado. */
export function targetsChanged(draft: ExerciseRow, saved: ExerciseRow) {
  return EDITABLE.some((key) => draft[key] !== saved[key]);
}

/** Una serie hecha necesita repeticiones y, salvo con peso corporal, su peso. */
export function canBeDone(set: Pick<SetRow, "weight" | "reps">, loadType: LoadType) {
  return !!set.reps && (loadType === "bodyweight" || set.weight !== null);
}

/** Tras editar: si le falta algo obligatorio, la serie deja de estar hecha. */
export function afterEdit(set: SetRow, loadType: LoadType): SetRow {
  if (!set.completed || canBeDone(set, loadType)) return set;
  return { ...set, completed: false, completedAt: null, restEndsAt: null };
}

/**
 * Una serie hecha a la que se le está vaciando un dato para escribir otro. Mientras
 * no se salga del campo no se guarda: así no se desmarca ni se pierde el descanso.
 */
export function stillCorrecting(set: SetRow, values: Partial<SetRow>, loadType: LoadType) {
  return set.completed && !afterEdit({ ...set, ...values }, loadType).completed;
}

/** Fuera del peso corporal, un peso vacío es un dato que falta, no 0 kg. */
const unknownWeight = (weight: number | null, loadType: LoadType) =>
  weight === null && loadType !== "bodyweight";

export function describeSet(set: { weight: number | null; reps: number }, loadType: LoadType) {
  const weight = set.weight ?? 0;
  if (loadType === "bodyweight") {
    return weight > 0 ? `+${formatNumber(weight)} kg × ${set.reps}` : `${set.reps} reps`;
  }
  const shown = set.weight === null ? "—" : formatNumber(set.weight);
  return `${shown} kg${loadType === "assisted" ? " de ayuda" : ""} × ${set.reps}`;
}

/** Texto corto para la columna «Anterior». */
export function shortSet(set: PastSet, loadType: LoadType) {
  if (unknownWeight(set.weight, loadType)) return `—×${set.reps}`;
  const weight = set.weight ?? 0;
  if (loadType === "bodyweight" && weight === 0) return `${set.reps} reps`;
  const sign = loadType === "bodyweight" ? "+" : loadType === "assisted" ? "−" : "";
  return `${sign}${formatNumber(weight)}×${set.reps}`;
}

/** Nombre del botón «Anterior»: empieza por lo que se ve, para poder decirlo en voz alta. */
export function copyPreviousLabel(previous: PastSet, loadType: LoadType, name: string) {
  return `${shortSet(previous, loadType)}: copiar en ${name} la marca anterior`;
}

/** Qué se ha mejorado en un récord. */
export function recordReason(kind: "weight" | "reps", loadType: LoadType) {
  if (kind === "reps") return "más repeticiones con ese peso";
  if (loadType === "assisted") return "menos ayuda";
  return loadType === "bodyweight" ? "más lastre" : "más peso";
}

/**
 * Récords que se enseñan de un ejercicio. En asistidos gana la MENOR ayuda; con
 * peso corporal, sin lastre mandan las repeticiones.
 */
export function headlineRecords<T extends Mark>(bests: T[], loadType: LoadType) {
  if (!bests.length) return [];
  const ascending = [...bests].sort((a, b) => a.weight - b.weight);
  const heaviest = ascending[ascending.length - 1];
  if (loadType === "external") return [{ label: "Récord de peso", mark: heaviest }];
  if (loadType === "assisted") return [{ label: "Menor ayuda", mark: ascending[0] }];
  const records = [];
  if (ascending[0].weight === 0) records.push({ label: "Récord sin lastre", mark: ascending[0] });
  if (heaviest.weight > 0) records.push({ label: "Récord con lastre", mark: heaviest });
  return records;
}

/** ¿Supera lo anterior? Sin datos previos no hay récord que superar. */
export function beats(mark: Mark, bests: Mark[], loadType: LoadType): RecordKind | null {
  if (!bests.length) return null;
  const weights = bests.map((best) => best.weight);
  const harder =
    loadType === "assisted"
      ? mark.weight < Math.min(...weights)
      : mark.weight > Math.max(...weights);
  if (harder) return "weight";
  const same = bests.find((best) => best.weight === mark.weight);
  return same && mark.reps > same.reps ? "reps" : null;
}

const counts = (set: SetRow): set is SetRow & { reps: number } =>
  set.completed && !set.warmup && set.reps !== null;

/**
 * Series de un entrenamiento que baten un récord, comparando cada una con el
 * historial y con las anteriores del mismo día. Calentamientos fuera.
 */
export function recordSets(sets: SetRow[], bests: Mark[], loadType: LoadType) {
  const found = new Map<string, RecordKind>();
  if (!bests.length) return found;
  const marks = new Map(bests.map((best) => [best.weight, best.reps]));
  const ordered = sets
    .filter(counts)
    .filter((set) => !unknownWeight(set.weight, loadType))
    .sort((a, b) => (a.completedAt ?? "").localeCompare(b.completedAt ?? ""));
  for (const set of ordered) {
    const weight = set.weight ?? 0;
    const current = [...marks].map(([w, reps]) => ({ weight: w, reps }));
    const kind = beats({ weight, reps: set.reps }, current, loadType);
    if (kind) found.set(set.id, kind);
    marks.set(weight, Math.max(set.reps, marks.get(weight) ?? 0));
  }
  return found;
}

/** Solo las marcas finales: si se mejoró varias veces, cuenta la mejor de cada tipo. */
export function achievedRecords(sets: SetRow[], bests: Mark[], loadType: LoadType) {
  const found = recordSets(sets, bests, loadType);
  const records = sets
    .filter(counts)
    .filter((set) => found.has(set.id))
    .map((set) => ({ kind: found.get(set.id)!, weight: set.weight ?? 0, reps: set.reps }));
  const better = (a: number, b: number) => (loadType === "assisted" ? a < b : a > b);
  return records.filter(
    (record, index) =>
      !records.some((other, at) => {
        // Un récord de peso y uno de repeticiones no se tapan, aunque sea el mismo peso.
        if (at === index || other.kind !== record.kind) return false;
        if (record.kind === "weight" && better(other.weight, record.weight)) return true;
        if (other.weight !== record.weight) return false;
        return other.reps > record.reps || (other.reps === record.reps && at < index);
      }),
  );
}

/**
 * La serie equivalente de la última vez: la 2.ª efectiva con la 2.ª efectiva, el
 * 1.er calentamiento con el 1.º. Si no la hubo, null: no se inventa.
 */
export function previousSet(sets: SetRow[], set: SetRow, last: PastSet[] | undefined) {
  const index = sets.filter((s) => s.warmup === set.warmup).findIndex((s) => s.id === set.id);
  return last?.filter((s) => s.warmup === set.warmup)[index] ?? null;
}

export type Trend = "up" | "down" | "same" | "mixed";

/** Diferencia con la serie anterior. En asistidos, menos ayuda es mejorar. */
export function compareSets(
  set: { weight: number | null; reps: number },
  previous: { weight: number | null; reps: number },
  loadType: LoadType,
): { trend: Trend; text: string } {
  // Si falta alguno de los dos pesos, solo se comparan las repeticiones.
  const missing =
    unknownWeight(set.weight, loadType) || unknownWeight(previous.weight, loadType);
  const weight = missing
    ? 0
    : Math.round(((set.weight ?? 0) - (previous.weight ?? 0)) * 1000) / 1000;
  const reps = set.reps - previous.reps;
  const signed = (n: number) => `${n > 0 ? "+" : "−"}${formatNumber(Math.abs(n))}`;
  const parts = [];
  if (weight) parts.push(`${signed(weight)} kg${loadType === "assisted" ? " de ayuda" : ""}`);
  if (reps) parts.push(`${signed(reps)} rep`);
  const scores = [Math.sign(weight) * (loadType === "assisted" ? -1 : 1), Math.sign(reps)];
  const gain = scores.some((s) => s > 0);
  const loss = scores.some((s) => s < 0);
  return {
    trend: gain && loss ? "mixed" : gain ? "up" : loss ? "down" : "same",
    text: parts.join(" · ") || "Igual",
  };
}

/** Segundos entrenados, sin contar pausas. */
export function elapsedSeconds(session: Session, now: number) {
  const end = Date.parse(session.endedAt ?? session.pausedAt ?? new Date(now).toISOString());
  return Math.max(0, Math.floor((end - Date.parse(session.startedAt)) / 1000) - session.pausedSeconds);
}

export function clock(seconds: number) {
  const two = (n: number) => String(n).padStart(2, "0");
  const hours = Math.floor(seconds / 3600);
  const rest = `${two(Math.floor((seconds % 3600) / 60))}:${two(seconds % 60)}`;
  return hours ? `${hours}:${rest}` : rest;
}

export function totals(exercises: ExerciseRow[], sets: SetRow[]) {
  const work = sets.filter(counts);
  return {
    exercises: exercises.filter((e) => work.some((s) => s.exerciseRowId === e.id)).length,
    sets: work.length,
    warmups: sets.filter((s) => s.completed && s.warmup).length,
    reps: work.reduce((sum, set) => sum + set.reps, 0),
    pending: sets.filter((s) => !s.completed).length,
  };
}

/** Series de un mismo ejercicio en el orden en que aparecen en el entrenamiento. */
export function setsOfExercise(exercises: ExerciseRow[], sets: SetRow[], exerciseId: string) {
  return exercises
    .filter((e) => e.exerciseId === exerciseId)
    .sort((a, b) => a.position - b.position)
    .flatMap((e) =>
      sets.filter((s) => s.exerciseRowId === e.id).sort((a, b) => a.position - b.position),
    );
}
