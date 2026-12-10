/** Los objetivos de un ejercicio de rutina, en una línea. */
import type { RoutineExercise } from "./data.ts";

type Targets = Pick<
  RoutineExercise,
  | "target_sets"
  | "target_reps_min"
  | "target_reps_max"
  | "target_weight_kg"
  | "target_rir"
  | "target_rpe"
  | "rest_seconds"
>;

const number = (value: number) => value.toLocaleString("es-ES");

export function targetSummary(item: Targets) {
  const reps =
    item.target_reps_min === item.target_reps_max
      ? item.target_reps_min
      : `${item.target_reps_min}–${item.target_reps_max}`;
  return [
    `${item.target_sets} × ${reps}`,
    item.target_weight_kg !== null && `${number(item.target_weight_kg)} kg`,
    item.target_rir !== null && `RIR ${number(item.target_rir)}`,
    item.target_rpe !== null && `RPE ${number(item.target_rpe)}`,
    item.rest_seconds ? `descanso ${item.rest_seconds} s` : "sin descanso",
  ]
    .filter(Boolean)
    .join(" · ");
}
