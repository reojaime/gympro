// Conflictos: qué se enseña (lo de este dispositivo frente a lo del servidor) y cómo
// se conserva lo propio sin pisar nada que la persona no haya visto.
import { applyQueue, type Change } from "./queue";
import { describeSet, formatNumber } from "./records";
import type { ExerciseRow, SetRow, Workout } from "./types";

export function conflictValues(
  change: Change,
  local: Workout,
  /** null mientras no se haya podido leer el servidor. */
  saved: Workout | null,
  queue: Change[] = [],
): { title: string; mine: string; saved: string | null } {
  const rowOf = (id?: string) =>
    local.exercises.find((e) => e.id === id) ?? saved?.exercises.find((e) => e.id === id);
  const names = (ids: string[]) => ids.map((id) => rowOf(id)?.name ?? "?").join(", ");
  const setText = (set: SetRow) => {
    const loadType = rowOf(set.exerciseRowId)?.loadType ?? "external";
    return [
      set.reps === null
        ? `${set.weight === null ? "sin peso" : `${formatNumber(set.weight)} kg`} · sin repeticiones`
        : describeSet({ ...set, reps: set.reps }, loadType),
      set.rir !== null && `RIR ${set.rir}`,
      set.rpe !== null && `RPE ${set.rpe}`,
      set.warmup && "calentamiento",
      set.completed ? "hecha" : "sin hacer",
    ]
      .filter(Boolean)
      .join(" · ");
  };

  if (change.kind === "set" || change.kind === "set_delete") {
    const theirs = saved?.sets.find((s) => s.id === change.id);
    const mine = change.set ?? local.sets.find((s) => s.id === change.id);
    const row = rowOf((mine ?? theirs)?.exerciseRowId);
    return {
      title: row ? `Una serie de ${row.name}` : "Una serie",
      mine: change.set ? setText(change.set) : "Borrada",
      saved: saved && (theirs ? setText(theirs) : "Ya no existe"),
    };
  }

  if (change.kind === "exercise_delete") {
    const theirs = saved?.exercises.find((e) => e.id === change.id);
    const sets = saved?.sets.filter((s) => s.exerciseRowId === change.id) ?? [];
    return {
      title: rowOf(change.id)?.name ?? "Un ejercicio",
      mine: "Quitarlo",
      // Todo lo que desaparecería al conservar la decisión de quitarlo.
      saved:
        saved &&
        (theirs
          ? `${describeOptions(theirs, filled(theirs))}. Apuntado: ${sets.map(setText).join(" / ") || "nada"}`
          : "Ya no existe"),
    };
  }

  if (change.kind === "exercise") {
    const mine = change.exercise!;
    const theirs = saved?.exercises.find((e) => e.id === change.id);
    // Sin lo del servidor no se sabe qué difiere: se enseña todo.
    const differ = OPTIONS.filter(([key]) => !theirs || mine[key] !== theirs[key]);
    const list = (row: ExerciseRow) => describeOptions(row, differ) || "Sin diferencias";
    return {
      title: `Opciones de ${mine.name}`,
      mine: list(mine),
      saved: saved && (theirs ? list(theirs) : "Ya no existe"),
    };
  }

  if (change.kind === "notes") {
    return {
      title: "Notas",
      mine: String(change.data.notes) || "Sin notas",
      saved: saved && (saved.session.notes || "Sin notas"),
    };
  }

  return {
    title: "Orden de los ejercicios",
    // El orden que quedaría al conservar el propio.
    mine: names(saved ? keptOrder(change, saved, queue) : (change.data.ids as string[])),
    saved:
      saved &&
      names([...saved.exercises].sort((a, b) => a.position - b.position).map((e) => e.id)),
  };
}

const OPTIONS = [
  ["targetSets", "Series"],
  ["repsMin", "Reps mín."],
  ["repsMax", "Reps máx."],
  ["targetWeight", "Peso"],
  ["targetRir", "RIR"],
  ["targetRpe", "RPE"],
  ["restSeconds", "Descanso"],
  ["notes", "Notas"],
] as const;

function describeOptions(row: ExerciseRow, options: readonly (typeof OPTIONS)[number][]) {
  return options
    .map(([key, label]) => {
      const value = row[key];
      return `${label}: ${typeof value === "number" ? formatNumber(value) : value || "—"}`;
    })
    .join(" · ");
}

const filled = (row: ExerciseRow) =>
  OPTIONS.filter(([key]) => row[key] !== null && row[key] !== "");

const inOrder = (workout: Workout) =>
  [...workout.exercises].sort((a, b) => a.position - b.position).map((e) => e.id);

/** El orden propio, sin los ejercicios que ya no están y con los nuevos al final. */
function keptOrder(change: Change, saved: Workout, queue: Change[]) {
  const there = inOrder(saved);
  const coming = queue.filter((c) => c.kind === "exercise" && c.base === 0).map((c) => c.id);
  const mine = (change.data.ids as string[]).filter((id) => there.includes(id) || coming.includes(id));
  return [...mine, ...there.filter((id) => !mine.includes(id))];
}

const CANNOT_KEEP = ["session_cancelled", "session_missing", "weight_required"];

/**
 * «Guardar lo mío»: una orden nueva, sobre lo que se acaba de enseñar del servidor y
 * sin forzar. "drop": no queda nada que enviar. null: no se puede (o aún no se sabe).
 */
export function mineResolution(
  change: Change,
  saved: Workout | null,
  queue: Change[],
  newId: () => string = () => crypto.randomUUID(),
): Change | "drop" | null {
  if (!saved || saved.session.status === "cancelled") return null;
  if (CANNOT_KEEP.includes(change.conflict ?? "")) return null;

  const next: Change = {
    ...change,
    op: newId(),
    prior: [],
    force: undefined,
    conflict: undefined,
    apart: undefined,
    sent: false,
    // Terminado en otro sitio: entra como corrección del historial.
    history: saved.session.status === "completed" || undefined,
  };
  const exerciseThere = (id?: string) =>
    saved.exercises.some((e) => e.id === id) ||
    queue.some((c) => c.kind === "exercise" && c.id === id && c.base === 0);

  if (change.kind === "set_delete") {
    const theirs = saved.sets.find((s) => s.id === change.id);
    return theirs ? { ...next, base: theirs.version } : "drop";
  }
  if (change.kind === "set") {
    const theirs = saved.sets.find((s) => s.id === change.id);
    if (theirs) return { ...next, base: theirs.version };
    if (!change.set || !exerciseThere(change.set.exerciseRowId)) return null;
    // Borrada: se guarda como una serie nueva.
    const id = newId();
    return { ...next, id, base: 0, set: { ...change.set, id, version: 0 } };
  }
  if (change.kind === "exercise_delete") {
    const theirs = saved.exercises.find((e) => e.id === change.id);
    if (!theirs) return "drop";
    const seen = saved.sets.filter((s) => s.exerciseRowId === change.id);
    const versions = Object.fromEntries(seen.map((s) => [s.id, s.version]));
    return { ...next, base: theirs.version, data: { known_versions: versions, known_ops: [] } };
  }
  if (change.kind === "exercise") {
    const theirs = saved.exercises.find((e) => e.id === change.id);
    if (theirs) return { ...next, base: theirs.version };
    // Un alta que no llegó a entrar; un ejercicio borrado se recupera en la entrega 3.
    return change.base === 0 && change.conflict !== "deleted" ? next : null;
  }
  if (change.kind === "notes") {
    return { ...next, data: { ...change.data, previous: saved.session.notes } };
  }
  return { ...next, data: { ids: keptOrder(change, saved, queue), previous: inOrder(saved) } };
}

/** Todo lo pendiente, una línea por cambio, sin necesidad del servidor. */
export function describePending(queue: Change[]) {
  const empty: Workout = {
    session: {
      id: "",
      name: "",
      status: "active",
      startedAt: "",
      endedAt: null,
      pausedAt: null,
      pausedSeconds: 0,
      notes: "",
    },
    exercises: [],
    sets: [],
  };
  // Los nombres salen de lo que la propia cola sabe.
  const local = applyQueue(
    empty,
    queue.filter((c) => c.kind === "exercise"),
  );
  return queue.map((change) => {
    const { title, mine } = conflictValues(change, local, null, queue);
    return { op: change.op, title, mine };
  });
}
