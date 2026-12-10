import { z } from "zod";

export const nameSchema = z
  .string()
  .trim()
  .min(1, "Escribe un nombre.")
  .max(80, "El nombre es demasiado largo.");

export const notesSchema = z.string().trim().max(2000, "Las notas son demasiado largas.");

/** Número escrito por una persona: admite coma decimal; vacío = sin valor. */
function optionalNumber(label: string, min: number, max: number) {
  const message = `${label}: escribe un número entre ${min} y ${max}.`;
  return z
    .string()
    .trim()
    .transform((text) => (text === "" ? null : Number(text.replace(",", "."))))
    .pipe(z.number(message).min(min, message).max(max, message).nullable());
}

function wholeNumber(label: string, min: number, max: number) {
  const message = `${label}: escribe un número entero entre ${min} y ${max}.`;
  return z
    .string()
    .trim()
    .regex(/^\d+$/, message)
    .transform(Number)
    .pipe(z.number().min(min, message).max(max, message));
}

export const targetSchema = z
  .object({
    target_sets: wholeNumber("Series", 1, 20),
    target_reps_min: wholeNumber("Repeticiones mínimas", 1, 1000),
    target_reps_max: wholeNumber("Repeticiones máximas", 1, 1000),
    target_weight_kg: optionalNumber("Peso", 0, 1000),
    rest_seconds: wholeNumber("Descanso", 0, 3600),
    target_rir: optionalNumber("RIR", 0, 10),
    target_rpe: optionalNumber("RPE", 1, 10),
    notes: notesSchema,
  })
  .refine((value) => value.target_reps_max >= value.target_reps_min, {
    message: "Las repeticiones máximas no pueden ser menos que las mínimas.",
  });

/** Intercambia un elemento con su vecino. En los extremos no cambia nada. */
export function moveItem<T>(list: T[], item: T, direction: "up" | "down") {
  const from = list.indexOf(item);
  const to = direction === "up" ? from - 1 : from + 1;
  if (from < 0 || to < 0 || to >= list.length) return list;
  const copy = [...list];
  [copy[from], copy[to]] = [copy[to], copy[from]];
  return copy;
}
