"use client";

import { CloudUpload } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { pendingSessions, saveQueue } from "./queue";
import { SyncStatus } from "./sync-status";
import type { Workout } from "./types";
import { useWorkout } from "./use-workout";

/** En el resumen: envía (o deja resolver) lo que quedó pendiente en este dispositivo. */
export function PendingChanges({ userId, workout }: { userId: string; workout: Workout }) {
  const store = useWorkout(userId, workout);
  const router = useRouter();
  const had = useRef(false);

  useEffect(() => {
    if (store.queue.length) had.current = true;
    else if (had.current) {
      had.current = false;
      router.refresh();
    }
  }, [store.queue.length, router]);

  return store.queue.length ? (
    <div className="card p-3">
      <SyncStatus store={store} />
    </div>
  ) : null;
}

/** Entrenamientos de esta cuenta con cambios sin enviar en este dispositivo. */
export function PendingList({ userId }: { userId: string }) {
  const [pending, setPending] = useState<ReturnType<typeof pendingSessions>>([]);
  useEffect(() => {
    const timer = window.setTimeout(() => setPending(pendingSessions(userId)), 0);
    return () => window.clearTimeout(timer);
  }, [userId]);

  return pending.map(({ sessionId, changes }) => (
    <div key={sessionId} className="card flex flex-col gap-2 border-danger p-4">
      <Link href={`/entrenar/${sessionId}`} className="flex min-h-10 items-center gap-3">
        <CloudUpload aria-hidden className="shrink-0 text-danger" />
        <span className="font-semibold">
          Tienes {changes} {changes === 1 ? "cambio" : "cambios"} sin enviar. Toca para guardarlos.
        </span>
      </Link>
      {/* Salida si ese entrenamiento ya no existe. */}
      <button
        type="button"
        onClick={() => {
          if (window.confirm("¿Descartar estos cambios? Se perderán.")) {
            saveQueue(userId, sessionId, []);
            setPending(pendingSessions(userId));
          }
        }}
        className="self-start text-sm text-muted underline"
      >
        Descartar
      </button>
    </div>
  ));
}

/** Cerrar sesión avisando: lo pendiente no se borra, se queda para esta cuenta. */
export function LogoutForm({ userId }: { userId: string }) {
  return (
    <form
      action="/auth/logout"
      method="post"
      className="flex flex-col"
      onSubmit={(event) => {
        const changes = pendingSessions(userId).reduce((sum, item) => sum + item.changes, 0);
        if (
          changes &&
          !window.confirm(
            `Tienes ${changes} cambios de entrenamiento sin enviar. No se borran: se quedan en este dispositivo y se enviarán cuando vuelvas a entrar con esta cuenta. ¿Cerrar sesión?`,
          )
        ) {
          event.preventDefault();
        }
      }}
    >
      <button type="submit" className="btn">
        Cerrar sesión
      </button>
    </form>
  );
}
