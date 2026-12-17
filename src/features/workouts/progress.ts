// Avance de un entrenamiento para la barra de series. Función pura: solo lee.
import { historyOf, recordSets, setsOfExercise } from "./records";
import type { ExerciseRow, History, SetRow } from "./types";

/** Avance de un ejercicio: series efectivas hechas, sin contar calentamientos. */
export function exerciseProgress(sets: SetRow[]) {
  const mine = sets.filter((s) => !s.warmup);
  const done = mine.filter((s) => s.completed).length;
  return { done, total: mine.length, complete: mine.length > 0 && done === mine.length };
}

/**
 * La serie que toca: la primera sin hacer (sin contar calentamientos) en el orden en que
 * se muestran. null si no queda ninguna.
 */
export function currentSetId(rows: SetRow[]): string | null {
  return rows.find((s) => !s.warmup && !s.completed)?.id ?? null;
}

/**
 * Ejercicio que conviene tener abierto. Sin `after`: el primero con series por hacer
 * (o el primero, si todo está hecho). Con `after`: el siguiente con series por hacer
 * o, si no queda ninguno, el siguiente a secas; null si `after` es el último.
 */
export function exerciseToOpen(
  exercises: ExerciseRow[],
  sets: SetRow[],
  after?: string,
): string | null {
  const ordered = [...exercises].sort((a, b) => a.position - b.position);
  const pending = (e: ExerciseRow) =>
    !exerciseProgress(sets.filter((s) => s.exerciseRowId === e.id)).complete;
  if (after === undefined) return (ordered.find(pending) ?? ordered[0])?.id ?? null;
  const index = ordered.findIndex((e) => e.id === after);
  const rest = ordered.slice(index + 1);
  return (rest.find(pending) ?? rest[0])?.id ?? null;
}

/**
 * Antes de tocar una tarjeta, seguir los datos visibles, incluida la recuperación local.
 * Después manda la elección explícita. null significa que se han plegado todas.
 */
export function visibleExercise(
  exercises: ExerciseRow[],
  sets: SetRow[],
  chosen: string | null | undefined,
): string | null {
  if (chosen === undefined) return exerciseToOpen(exercises, sets);
  return exercises.some((exercise) => exercise.id === chosen) ? chosen : null;
}

export type Segment = {
  id: string;
  /** Serie completada. */
  done: boolean;
  /** Serie completada que bate un récord (comparada con el historial y con el propio día). */
  record: boolean;
  /** Primera serie de un ejercicio que no es el primero: lleva un hueco delante. */
  gap: boolean;
  /** Fila del ejercicio al que pertenece. */
  exercise: string;
};

export type ExerciseSpan = {
  id: string;
  done: number;
  total: number;
  records: number;
  complete: boolean;
  /** Al menos una serie hecha: la barra del ejercicio se enciende (amarilla si faltan series). */
  touched: boolean;
};

export type Progress = {
  segments: Segment[];
  /** Un bloque por ejercicio con series efectivas, en orden. */
  exercises: ExerciseSpan[];
  done: number;
  total: number;
  records: number;
  /** Texto para lectores de pantalla. */
  label: string;
};

/**
 * Un segmento por serie efectiva (sin calentamientos), en el orden del entrenamiento.
 * Los récords se calculan igual que en la tarjeta de cada ejercicio.
 */
export function seriesProgress(
  exercises: ExerciseRow[],
  sets: SetRow[],
  past: History,
): Progress {
  const segments: Segment[] = [];
  const ordered = [...exercises].sort((a, b) => a.position - b.position);

  for (const exercise of ordered) {
    const mine = sets
      .filter((s) => s.exerciseRowId === exercise.id && !s.warmup)
      .sort((a, b) => a.position - b.position);
    if (!mine.length) continue;
    const records = recordSets(
      setsOfExercise(exercises, sets, exercise.exerciseId),
      historyOf(past, exercise).bests,
      exercise.loadType,
    );
    const first = segments.length === 0;
    mine.forEach((set, index) => {
      segments.push({
        id: set.id,
        done: set.completed,
        record: set.completed && records.has(set.id),
        gap: index === 0 && !first,
        exercise: exercise.id,
      });
    });
  }

  const spans: ExerciseSpan[] = [];
  for (const segment of segments) {
    let span = spans[spans.length - 1];
    if (!span || span.id !== segment.exercise) {
      span = { id: segment.exercise, done: 0, total: 0, records: 0, complete: false, touched: false };
      spans.push(span);
    }
    span.total += 1;
    if (segment.done) span.done += 1;
    if (segment.record) span.records += 1;
    span.complete = span.done === span.total;
    span.touched = span.done > 0;
  }
  const done = segments.filter((s) => s.done).length;
  const total = segments.length;
  const records = segments.filter((s) => s.record).length;
  const finished = spans.filter((s) => s.complete).length;
  const label =
    total === 0
      ? "Todavía no hay series"
      : `${finished} de ${spans.length} ${spans.length === 1 ? "ejercicio hecho" : "ejercicios hechos"}, ` +
        `${done} de ${total} ${total === 1 ? "serie hecha" : "series hechas"}` +
        (records ? `, ${records} ${records === 1 ? "récord" : "récords"}` : "");
  return { segments, exercises: spans, done, total, records, label };
}
