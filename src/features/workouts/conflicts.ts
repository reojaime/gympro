// Texto del aviso de conflicto: lo de este dispositivo frente a lo del servidor.
import type { Change } from "./queue";
import { describeSet } from "./records";
import type { ExerciseRow, SetRow, Workout } from "./types";

export function conflictValues(
  change: Change,
  local: Workout,
  /** null mientras no se haya podido leer el servidor. */
  saved: Workout | null,
): { title: string; mine: string; saved: string | null } {
  const rowOf = (id?: string) =>
    local.exercises.find((e) => e.id === id) ?? saved?.exercises.find((e) => e.id === id);
  const names = (ids: string[]) => ids.map((id) => rowOf(id)?.name ?? "?").join(", ");
  const setText = (set: SetRow) => {
    const loadType = rowOf(set.exerciseRowId)?.loadType ?? "external";
    return [
      set.reps === null ? "sin repeticiones" : describeSet({ ...set, reps: set.reps }, loadType),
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
    const sets = saved?.sets.filter((s) => s.exerciseRowId === change.id) ?? [];
    return {
      title: rowOf(change.id)?.name ?? "Un ejercicio",
      mine: "Quitarlo",
      saved:
        saved &&
        (saved.exercises.some((e) => e.id === change.id)
          ? sets.map(setText).join(" / ") || "Sin series"
          : "Ya no existe"),
    };
  }

  if (change.kind === "exercise") {
    const mine = change.exercise!;
    const theirs = saved?.exercises.find((e) => e.id === change.id);
    const differ = OPTIONS.filter(([key]) => theirs && mine[key] !== theirs[key]);
    const list = (row: ExerciseRow) =>
      differ.map(([key, label]) => `${label}: ${row[key] ?? "—"}`).join(" · ") || "Sin diferencias";
    return {
      title: `Opciones de ${mine.name}`,
      mine: theirs ? list(mine) : "Tus cambios",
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
    mine: names(change.data.ids as string[]),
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
