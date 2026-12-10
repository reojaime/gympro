/** Lo que el navegador envía para guardar. El servidor no admite nada más. */
import { z } from "zod";
import { EQUIPMENT, LOAD_TYPES, MUSCLES } from "../../exercises/catalog.ts";
import { nameSchema, notesSchema } from "../validation.ts";

const keys = <T extends object>(object: T) => Object.keys(object) as [keyof T & string];

const item = z
  .strictObject({
    exercise_id: z.guid(),
    custom: z.boolean(),
    target_sets: z.int().min(1).max(20),
    target_reps_min: z.int().min(1).max(1000),
    target_reps_max: z.int().min(1).max(1000),
    target_weight_kg: z.number().min(0).max(1000).nullable(),
    rest_seconds: z.int().min(0).max(3600),
    target_rir: z.number().min(0).max(10).nullable(),
    target_rpe: z.number().min(1).max(10).nullable(),
    notes: notesSchema,
  })
  .refine((value) => value.target_reps_max >= value.target_reps_min);

export const importSchema = z.strictObject({
  routine_id: z.guid(),
  name: nameSchema,
  notes: notesSchema,
  new_exercises: z
    .array(
      z.strictObject({
        id: z.guid(),
        name: nameSchema,
        primary_muscle: z.enum(keys(MUSCLES)),
        equipment: z.enum(keys(EQUIPMENT)),
        load_type: z.enum(keys(LOAD_TYPES)),
      }),
    )
    .max(100),
  days: z
    .array(z.strictObject({ name: nameSchema, exercises: z.array(item).max(40) }))
    .min(1)
    .max(14),
});

export type ImportPayload = z.infer<typeof importSchema>;
