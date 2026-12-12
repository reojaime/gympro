"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { OTHER_ACCOUNT } from "@/features/auth/owner";
import { formDb, ownerDb } from "@/features/auth/owner-db";
import { userDb } from "@/lib/user-db";
import { getHistory, getWorkout } from "./data";
import type { Change } from "./queue";
import type { Status } from "./types";

const id = z.guid();

const changeSchema = z.object({
  kind: z.enum(["set", "set_delete", "exercise", "exercise_delete", "order", "notes"]),
  id,
  op: id,
  base: z.number().int().min(0),
  prior: z.array(id).max(500),
  data: z.record(z.string(), z.unknown()),
  force: z.boolean().optional(),
  history: z.boolean().optional(),
});

export async function startWorkout(formData: FormData) {
  const { supabase } = await formDb(formData);
  const session = id.parse(formData.get("session_id"));
  const day = formData.get("day_id") ? id.parse(formData.get("day_id")) : null;
  const { error } = await supabase.rpc("start_workout", {
    p_session_id: session,
    p_routine_day_id: day,
  });
  if (error) {
    if (error.message.includes("workout_already_open")) redirect("/entrenar?error=abierto");
    if (error.message.includes("routine_day_empty")) redirect("/entrenar?error=vacio");
    if (error.message.includes("routine_day_not_found")) redirect("/entrenar?aviso=cambiado");
    throw new Error(error.message);
  }
  revalidatePath("/", "layout");
  redirect(`/entrenar/${session}`);
}

/** Pausar, reanudar, finalizar o cancelar. Solo devuelve ok si el servidor lo confirmó. */
export async function setWorkoutStatus(userId: string, sessionId: string, status: Status) {
  const db = await ownerDb(userId);
  if (!db) return { ok: false as const, message: OTHER_ACCOUNT };
  const { error } = await db.supabase.rpc("set_workout_status", {
    p_session_id: id.parse(sessionId),
    p_status: status,
  });
  if (error) {
    return {
      ok: false as const,
      message: /invalid_transition|session_not_found/.test(error.message)
        ? "Este entrenamiento ya se cerró en otro dispositivo. Recarga la página."
        : "No se pudo guardar. Inténtalo de nuevo.",
    };
  }
  revalidatePath("/", "layout");
  return { ok: true as const };
}

export type SaveResult =
  | { result: "ok"; version?: number }
  | { result: "conflict"; reason: string }
  | { result: "wrong_user" }
  /** permanent: reintentar daría el mismo error. */
  | { result: "error"; permanent: boolean };

/**
 * Guarda un cambio pendiente. `userId` es el dueño de la cola: si la sesión
 * abierta es de otra cuenta, no se envía nada.
 */
export async function saveChange(
  userId: string,
  sessionId: string,
  change: Change,
): Promise<SaveResult> {
  const { supabase, user } = await userDb();
  if (user.id !== userId) return { result: "wrong_user" };
  const parsed = changeSchema.safeParse(change);
  if (!parsed.success || !id.safeParse(sessionId).success) {
    return { result: "error", permanent: true };
  }
  const { data, error } = await supabase.rpc("apply_workout_change", {
    p_session_id: sessionId,
    p_change: parsed.data,
  });
  if (!error) return data as SaveResult;
  // La base de datos rechaza la serie: reintentar no sirve, la persona tiene que corregirla.
  if (error.message.includes("weight_required")) {
    return { result: "conflict", reason: "weight_required" };
  }
  // 22 y 23: datos que la base de datos no admite. 42: sin permiso. P0: no existe.
  return { result: "error", permanent: /^(22|23|42|P0)/.test(error.code ?? "") };
}

export async function loadWorkout(sessionId: string) {
  return getWorkout(sessionId);
}

export async function loadExerciseHistory(userId: string, exerciseId: string, before?: string) {
  const { user } = await userDb();
  if (user.id !== userId) throw new Error("Hay otra cuenta abierta.");
  return getHistory([id.parse(exerciseId)], { before });
}

export async function deleteWorkout(formData: FormData) {
  const { supabase } = await formDb(formData);
  const session = id.parse(formData.get("session_id"));
  const { data, error } = await supabase
    .from("workout_sessions")
    .delete()
    .eq("id", session)
    .in("status", ["completed", "cancelled"])
    .select("id");
  if (error) throw new Error(error.message);
  revalidatePath("/", "layout");
  redirect(data.length ? "/historial" : "/historial?aviso=cambiado");
}
