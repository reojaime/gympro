"use server";

import { revalidatePath } from "next/cache";
import { OTHER_ACCOUNT } from "@/features/auth/owner";
import { ownerDb } from "@/features/auth/owner-db";
import { importSchema } from "./schema";

export type ImportResult = { ok: true; id: string; created: boolean } | { ok: false; error: string };

/**
 * Guarda la rutina revisada. El propietario sale de la sesión, y la base de datos la
 * crea entera o nada. Repetir la llamada con el mismo identificador no duplica.
 */
export async function importRoutine(owner: string, input: unknown): Promise<ImportResult> {
  const db = await ownerDb(owner);
  if (!db) return { ok: false, error: OTHER_ACCOUNT };
  const parsed = importSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "Hay datos que no son válidos. Revisa la vista previa." };
  }
  const { data, error } = await db.supabase.rpc("import_routine", { p_routine: parsed.data });
  if (error) {
    // 23503: un ejercicio elegido ya no existe (borrado desde otro dispositivo).
    return {
      ok: false,
      error:
        error.code === "23503"
          ? "Algún ejercicio elegido ya no existe. Recarga la página y vuelve a elegirlo. No se ha guardado nada."
          : "No se ha podido guardar. No ha quedado nada a medias: comprueba la conexión y vuelve a intentarlo.",
    };
  }
  revalidatePath("/", "layout");
  return { ok: true, id: parsed.data.routine_id, created: data === true };
}
