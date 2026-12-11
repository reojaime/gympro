"use client";

import { CloudUpload } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { closeAccount } from "@/features/offline/snapshot";
import { useElsewhere } from "@/features/offline/use-elsewhere";
import { damagedSessions, discardPending, onlyInMemory, pendingSessions } from "./queue";
import { SyncStatus } from "./sync-status";
import type { Workout } from "./types";
import { useWorkout } from "./use-workout";

/** En el resumen: envía (o deja resolver) lo que quedó pendiente en este dispositivo. */
export function PendingChanges(props: { userId: string; workout: Workout }) {
  // Con otra cuenta abierta no se envía nada desde aquí.
  return useElsewhere(props.userId) ? null : <PendingStatus {...props} />;
}

function PendingStatus({ userId, workout }: { userId: string; workout: Workout }) {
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

  return store.queue.length || store.damaged ? (
    <div className="card p-3">
      <SyncStatus store={store} />
    </div>
  ) : null;
}

/** Entrenamientos de esta cuenta con cambios sin enviar en este dispositivo. */
export function PendingList({ userId }: { userId: string }) {
  const [pending, setPending] = useState<ReturnType<typeof pendingSessions>>([]);
  const [damaged, setDamaged] = useState<string[]>([]);
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setPending(pendingSessions(userId));
      setDamaged(damagedSessions(userId));
    }, 0);
    return () => window.clearTimeout(timer);
  }, [userId]);

  const unreadable = damaged.map((sessionId) => (
    <Link
      key={`danada-${sessionId}`}
      href={`/entrenar/${sessionId}`}
      className="card flex min-h-12 items-center gap-3 border-danger p-4 font-semibold"
    >
      <CloudUpload aria-hidden className="shrink-0 text-danger" />
      Hay cambios en este dispositivo que no se pueden leer. Toca para revisarlo.
    </Link>
  ));

  const waiting = pending.map(({ sessionId, changes }) => (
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
        onClick={async () => {
          if (!window.confirm("¿Descartar estos cambios? Se perderán.")) return;
          if (await discardPending(userId, sessionId)) setPending(pendingSessions(userId));
          else window.alert("Ese entrenamiento está abierto en otra pestaña. Resuélvelo allí.");
        }}
        className="self-start text-sm text-muted underline"
      >
        Descartar
      </button>
    </div>
  ));

  return [...unreadable, ...waiting];
}

/** Cerrar sesión avisando de lo pendiente y de qué le pasará. */
export function LogoutForm({ userId }: { userId: string }) {
  return (
    <form
      action="/auth/logout"
      method="post"
      className="flex flex-col"
      onSubmit={(event) => {
        // Sin conexión la sesión no se cierra: no hay que borrar la copia del entrenamiento.
        if (!navigator.onLine) {
          event.preventDefault();
          window.alert("Sin conexión no se puede cerrar sesión. Inténtalo cuando vuelva Internet.");
          return;
        }
        const changes = pendingSessions(userId).reduce((sum, item) => sum + item.changes, 0);
        const lost = onlyInMemory(userId);
        const count = (n: number) => `${n} ${n === 1 ? "cambio" : "cambios"} de entrenamiento`;
        const message = lost
          ? `Este navegador no ha podido guardar ${count(lost)}. Si cierras sesión se perderá lo que no esté enviado. ¿Cerrar sesión?`
          : `Hay ${count(changes)} sin enviar. No se borra nada: se queda en este dispositivo y se enviará cuando vuelvas a entrar con esta cuenta. ¿Cerrar sesión?`;
        if (changes && !window.confirm(message)) event.preventDefault();
        // Sin sesión no debe quedar el entrenamiento a la vista en el modo sin conexión.
        else closeAccount();
      }}
    >
      <button type="submit" className="btn">
        Cerrar sesión
      </button>
    </form>
  );
}
