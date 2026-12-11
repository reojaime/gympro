"use client";

import { Check, CloudOff, CloudUpload, LoaderCircle, TriangleAlert } from "lucide-react";
import { useEffect, useState } from "react";
import { loadWorkout } from "./actions";
import { conflictValues } from "./conflicts";
import type { Change } from "./queue";
import type { Workout } from "./types";
import type { WorkoutStore } from "./use-workout";

const REASONS: Record<string, string> = {
  changed: "También se cambió en otro dispositivo.",
  deleted: "Se borró en otro dispositivo.",
  session_closed: "El entrenamiento ya se finalizó en otro dispositivo.",
  session_cancelled: "El entrenamiento se canceló en otro dispositivo.",
  session_missing: "El entrenamiento ya no existe.",
  weight_required: "No se puede dar por hecha una serie sin su peso.",
};
const CANNOT_KEEP = ["session_cancelled", "session_missing", "weight_required"];

/** Estado real del guardado y, si hace falta, la decisión ante un conflicto. */
export function SyncStatus({ store }: { store: WorkoutStore }) {
  const { state, queue, storageOk } = store;
  const conflicts = queue.filter((c) => c.conflict);
  const pending = queue.length;
  const count = `${pending} ${pending === 1 ? "cambio pendiente" : "cambios pendientes"}`;

  const view = conflicts.length
    ? { Icon: TriangleAlert, text: "Necesita tu decisión", tone: "text-danger" }
    : {
        checking: { Icon: LoaderCircle, text: "Comprobando…", tone: "text-muted" },
        saved: { Icon: Check, text: "Guardado en la nube", tone: "text-accent" },
        saving: { Icon: LoaderCircle, text: "Guardando…", tone: "text-muted" },
        pending: { Icon: CloudUpload, text: count, tone: "text-muted" },
        damaged: { Icon: TriangleAlert, text: "Faltan cambios por revisar", tone: "text-danger" },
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
            className={view.Icon === LoaderCircle ? "animate-spin" : undefined}
          />
          {view.text}
        </p>
        {(state === "error" || state === "offline") && pending > 0 && (
          <button type="button" onClick={store.retryNow} className="text-sm underline">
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

      {state === "offline" && pending > 0 && storageOk && (
        <p className="text-sm text-muted">
          Sigue entrenando: queda guardado en este dispositivo y se enviará al volver la conexión.
          No cierres sesión ni borres los datos del navegador.
        </p>
      )}
      {state === "error" && store.gaveUp && pending > 0 && (
        <p className="text-sm text-muted">
          He dejado de reintentarlo solo.{" "}
          {storageOk && "Tus cambios siguen guardados en este dispositivo. "}Pulsa «Reintentar
          ahora» cuando quieras.
        </p>
      )}
      {state === "wrong_user" && (
        <p className="text-sm text-muted">
          Estos cambios son de otra cuenta y no se envían.{" "}
          {storageOk
            ? "Se quedan aquí hasta que vuelvas a entrar con ella."
            : "Solo están en esta pestaña: entra con ella desde otra sin cerrar esta."}
        </p>
      )}
      {!storageOk && (
        <p role="alert" className="text-sm text-danger">
          Este navegador no deja guardar una copia en el dispositivo. Lo pendiente solo está en
          esta pestaña: no la cierres ni la recargues hasta ver «Guardado en la nube».
        </p>
      )}
      {store.damaged && (
        <div role="alert" className="flex flex-col items-start gap-1 text-sm text-danger">
          <p>
            Había cambios guardados en este dispositivo que no se pueden leer y no se han enviado.
            Comprueba que el entrenamiento esté completo.
          </p>
          <button
            type="button"
            onClick={() => {
              if (window.confirm("¿Borrar los datos ilegibles? No se puede deshacer.")) {
                store.discardDamaged();
              }
            }}
            className="underline"
          >
            Ya lo he comprobado, borrarlos
          </button>
        </div>
      )}

      {conflicts.length > 0 && <Conflicts store={store} conflicts={conflicts} />}
    </div>
  );
}

function Conflicts({ store, conflicts }: { store: WorkoutStore; conflicts: Change[] }) {
  const sessionId = store.workout.session.id;
  const [saved, setSaved] = useState<Workout | null>(null);
  const key = conflicts.map((c) => c.op).join();

  // Lo que hay ahora en el servidor, para poder comparar antes de decidir.
  useEffect(() => {
    let current = true;
    loadWorkout(sessionId).then(
      (fresh) => current && setSaved(fresh),
      () => {}, // Sin conexión o ya no existe: se enseña solo lo propio.
    );
    return () => {
      current = false;
    };
  }, [sessionId, key]);

  return conflicts.map((change) => {
    const values = conflictValues(change, store.workout, saved);
    const reason = change.conflict!;
    return (
      <div key={change.op} role="alert" className="card flex flex-col gap-2 border-danger p-3">
        <p className="font-semibold">{values.title}</p>
        <p className="text-sm text-muted">{REASONS[reason] ?? REASONS.changed}</p>
        <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1 text-sm break-words">
          <dt className="text-muted">Lo tuyo</dt>
          <dd>{values.mine}</dd>
          {values.saved !== null && (
            <>
              <dt className="text-muted">Guardado</dt>
              <dd>{values.saved}</dd>
            </>
          )}
        </dl>
        <div className="flex flex-wrap gap-2">
          {!CANNOT_KEEP.includes(reason) && (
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
    );
  });
}
