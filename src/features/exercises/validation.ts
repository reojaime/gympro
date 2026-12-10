import { z } from "zod";
import { EQUIPMENT, LOAD_TYPES, MUSCLES } from "./catalog";

const keys = <T extends object>(object: T) => Object.keys(object) as [keyof T & string];

export const exerciseSchema = z.object({
  name: z.string().trim().min(1, "Escribe un nombre.").max(80, "El nombre es demasiado largo."),
  primary_muscle: z.enum(keys(MUSCLES), "Elige el músculo principal."),
  secondary_muscles: z.array(z.enum(keys(MUSCLES))).max(8, "Elige como mucho 8 músculos."),
  equipment: z.enum(keys(EQUIPMENT), "Elige el equipamiento."),
  load_type: z.enum(keys(LOAD_TYPES), "Elige cómo se cuenta el peso."),
});
