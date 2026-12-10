/**
 * Une el borrador con las decisiones de la persona sobre cada ejercicio y dice qué
 * falta antes de poder guardar. Los objetivos se validan como en la edición manual.
 */
import type { Equipment, Exercise, LoadType, Muscle } from "../../exercises/catalog.ts";
import { nameSchema, notesSchema, targetSchema } from "../validation.ts";
import { exerciseKey, matchExercise } from "./match.ts";
import type { ImportDraft, ImportExercise } from "./parse.ts";
import type { ImportPayload } from "./schema.ts";

export const DEFAULT_REST = "90";

export type Choice =
  | { type: "pending" }
  | { type: "skip" }
  | { type: "existing"; id: string }
  | {
      type: "new";
      id: string;
      name: string;
      primary_muscle: Muscle | "";
      equipment: Equipment | "";
      load_type: LoadType;
    };
export type Choices = Record<string, Choice>;

/** `at`: "name", "notes", "day.0" o "día.ejercicio" ("0.2"). */
export type ImportProblem = { at: string; message: string };

/** El mismo ejercicio repetido en varios días se decide una sola vez. */
export const choiceKey = (item: ImportExercise) =>
  `${exerciseKey(item.name)}|${item.load_type ?? ""}|${item.equipment ?? ""}`;

export function initialChoices(draft: ImportDraft, exercises: Exercise[]): Choices {
  const choices: Choices = {};
  for (const item of draft.days.flatMap((day) => day.exercises)) {
    const match = matchExercise(item, exercises);
    choices[choiceKey(item)] =
      match.status === "exact" ? { type: "existing", id: match.id! } : { type: "pending" };
  }
  return choices;
}

export function checkImport(
  draft: ImportDraft,
  choices: Choices,
  exercises: Exercise[],
  routineId: string,
): { errors: ImportProblem[]; payload?: ImportPayload } {
  const errors: ImportProblem[] = [];
  const byId = new Map(exercises.map((exercise) => [exercise.id, exercise]));
  const created = new Map<string, ImportPayload["new_exercises"][number]>();

  const text = (at: string, schema: typeof nameSchema, value: string, label: string) => {
    const result = schema.safeParse(value);
    if (!result.success) errors.push({ at, message: `${label}: ${result.error.issues[0].message}` });
    return result.data ?? "";
  };
  const name = text("name", nameSchema, draft.name, "Nombre de la rutina");
  const notes = text("notes", notesSchema, draft.notes, "Notas de la rutina");

  const days = draft.days.map((day, d) => ({
    name: text(`day.${d}`, nameSchema, day.name, "Nombre del día"),
    exercises: day.exercises.flatMap((item, e) => {
      const at = `${d}.${e}`;
      const choice = choices[choiceKey(item)] ?? { type: "pending" };
      if (choice.type === "skip") return [];

      const targets = targetSchema.safeParse({
        ...item.targets,
        rest_seconds: item.targets.rest_seconds.trim() || DEFAULT_REST,
      });
      for (const issue of targets.error?.issues ?? []) errors.push({ at, message: issue.message });

      let exercise: { exercise_id: string; custom: boolean } | undefined;
      if (choice.type === "existing") {
        const found = byId.get(choice.id);
        if (found) exercise = { exercise_id: found.id, custom: found.custom };
      } else if (choice.type === "new") {
        const newName = nameSchema.safeParse(choice.name);
        if (!newName.success) {
          errors.push({ at, message: `Ejercicio nuevo: ${newName.error.issues[0].message}` });
        } else if (!choice.primary_muscle || !choice.equipment) {
          errors.push({ at, message: "Elige el músculo y el material del ejercicio nuevo." });
        } else {
          created.set(choice.id, {
            id: choice.id,
            name: newName.data,
            primary_muscle: choice.primary_muscle,
            equipment: choice.equipment,
            load_type: choice.load_type,
          });
          exercise = { exercise_id: choice.id, custom: true };
        }
      }
      if (!exercise && choice.type !== "new") {
        errors.push({ at, message: `Elige qué ejercicio es «${item.name || "sin nombre"}».` });
      }
      return exercise && targets.success ? [{ ...exercise, ...targets.data }] : [];
    }),
  }));

  const kept = draft.days
    .flatMap((day) => day.exercises)
    .filter((item) => choices[choiceKey(item)]?.type !== "skip");
  if (!kept.length) errors.push({ at: "name", message: "No queda ningún ejercicio que importar." });

  if (errors.length) return { errors };
  return {
    errors,
    payload: { routine_id: routineId, name, notes, new_exercises: [...created.values()], days },
  };
}
