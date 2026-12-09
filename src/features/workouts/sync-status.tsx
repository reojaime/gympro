"use client";

import { Check, CloudOff, CloudUpload, LoaderCircle, TriangleAlert } from "lucide-react";
import type { Change } from "./queue";
import { describeSet } from "./records";
import type { WorkoutStore } from "./use-workout";

const REASONS: Record<string, string> = {
  changed: "También se cambió en otro dispositivo.",
  deleted: "Se borró en otro dispositivo.",
  session_closed: "El entrenamiento ya se finalizó en otro dispositivo.",
  session_cancelled: "El entrenamiento se canceló en otro dispositivo.",
  session_missing: "El entrenamiento ya no existe.",
};

function describe(change: Change, store: WorkoutStore) {
  const nameOf = (rowId?: string) =>
    store.workout.exercises.find((e) => e.id === rowId)?.name ?? "un ejercicio";
  if (change.set) {
    const exercise = store.workout.exercises.find((e) => e.id === change.set!.exerciseRowId);
    const values =
      change.set.reps === null
        ? "sin repeticiones"
        : describeSet(
            { weight: change.set.weight, reps: change.set.reps },
            exercise?.loadType ?? "external",
          );
    return `Tu serie de ${nameOf(change.set.exerciseRowId)}: ${values}`;
  }
  if (change.kind === "set_delete") return "Borraste una serie";
  if (change.kind === "exercise_delete") return `Quitaste ${nameOf(change.id)}`;
  if (change.exercise) return `Tus cambios en ${change.exercise.name}`;
  if (change.kind === "notes") return `Tus notas: «${String(change.data.notes).slice(0, 80)}»`;
  return "El orden de los ejercicios";
}

/** Estado real del guardado y, si hace falta, la decisión ante un conflicto. */
export function SyncStatus({ store }: { store: WorkoutStore }) {
  const { state, queue, storageOk } = store;
  const conflicts = queue.filter((c) => c.conflict);
  const pending = queue.length;
  const count = `${pending} ${pending === 1 ? "cambio pendiente" : "cambios pendientes"}`;

  const view = conflicts.length
    ? { Icon: TriangleAlert, text: "Necesita tu decisión", tone: "text-danger" }
    : {
        saved: { Icon: Check, text: "Guardado", tone: "text-accent" },
        saving: { Icon: LoaderCircle, text: "Guardando…", tone: "text-muted" },
        pending: { Icon: CloudUpload, text: count, tone: "text-muted" },
        offline: {
          Icon: CloudOff,
          text: pending ? `Sin conexión · ${count}` : "Sin conexión",
          tone: "text-danger",
        },
        error: {
          Icon: TriangleAlert,
          text: pending ? `Error de sincronización · ${count}` : "Error de sincronización",
          tone: "text-danger",
        },
        wrong_user: { Icon: TriangleAlert, text: "Hay otra cuenta abierta", tone: "text-danger" },
      }[state];
  const first = queue.find((c) => !c.conflict);

  return (
    <div className="flex flex-col gap-2">
      <div className="flex min-h-8 flex-wrap items-center gap-x-3 gap-y-1">
        <p role="status" className={`flex items-center gap-2 text-sm font-semibold ${view.tone}`}>
          <view.Icon
            aria-hidden
            size={16}
            className={state === "saving" ? "animate-spin" : undefined}
          />
          {view.text}
        </p>
        {(state === "error" || state === "offline") && pending > 0 && (
          <button type="button" onClick={() => void store.flush()} className="text-sm underline">
            Reintentar ahora
          </button>
        )}
        {state === "error" && first && (
          <button
            type="button"
            onClick={() => {
              if (window.confirm("¿Descartar el cambio que no se puede guardar?")) {
                void store.discard(first);
              }
            }}
            className="text-sm text-muted underline"
          >
            Descartarlo
          </button>
        )}
      </div>

      {state === "offline" && pending > 0 && (
        <p className="text-sm text-muted">
          Sigue entrenando: queda guardado en este dispositivo y se enviará al volver la conexión.
          No cierres sesión ni borres los datos del navegador.
        </p>
      )}
      {state === "wrong_user" && (
        <p className="text-sm text-muted">
          Estos cambios son de otra cuenta y no se envían. Se quedan aquí hasta que vuelvas a
          entrar con ella.
        </p>
      )}
      {!storageOk && (
        <p role="alert" className="text-sm text-danger">
          Este navegador no deja guardar una copia local. No cierres la pestaña hasta ver
          «Guardado».
        </p>
      )}

      {conflicts.map((change) => (
        <div key={change.op} role="alert" className="card flex flex-col gap-2 border-danger p-3">
          <p className="font-semibold">{describe(change, store)}</p>
          <p className="text-sm text-muted">{REASONS[change.conflict!] ?? REASONS.changed}</p>
          <div className="flex flex-wrap gap-2">
            {change.conflict !== "session_cancelled" && change.conflict !== "session_missing" && (
              <button type="button" onClick={() => store.keepMine(change)} className="btn btn-primary">
                Guardar lo mío
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                if (window.confirm("¿Descartar tu cambio? No se puede deshacer.")) {
                  void store.discard(change);
                }
              }}
              className="btn"
            >
              Descartar lo mío
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}
