"use client";

import { CloudUpload } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { allowLeave } from "@/features/auth/leaving";
import { OWNER_FIELD } from "@/features/auth/owner";
import { closeAccount, isElsewhere } from "@/features/offline/snapshot";
import { useElsewhere } from "@/features/offline/use-elsewhere";
import { findWorkout } from "./actions";
import { describePending } from "./conflicts";
import {
  damagedSessions,
  discardPending,
  loadQueue,
  onlyInMemory,
  pendingSessions,
  readQueue,
} from "./queue";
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

/** Cada cambio tiene su identificador: si no varían, es lo mismo. */
const contents = (queue: { op: string }[]) => queue.map((c) => c.op).join();

/** Entrenamientos de esta cuenta con cambios sin enviar en este dispositivo. */
export function PendingList({ userId }: { userId: string }) {
  const [pending, setPending] = useState<ReturnType<typeof pendingSessions>>([]);
  const [damaged, setDamaged] = useState<string[]>([]);
  /** El entrenamiento que ya no existe y qué se está enseñando de él. */
  const [review, setReview] = useState<{ sessionId: string; seen: string } | null>(null);
  const elsewhere = useElsewhere(userId);
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setPending(pendingSessions(userId));
      setDamaged(damagedSessions(userId));
    }, 0);
    return () => window.clearTimeout(timer);
  }, [userId]);

  // Con otra cuenta abierta no se enseña ni se descarta nada desde aquí.
  if (elsewhere) return null;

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

  // La cuenta puede cambiar mientras se pregunta o se espera.
  const mine = () => !isElsewhere(userId);

  /** Solo se descarta lo de un entrenamiento que ya no existe, y enseñándolo antes. */
  const check = async (sessionId: string) => {
    if (!mine()) return;
    let found: "exists" | "missing";
    try {
      found = await findWorkout(userId, sessionId);
    } catch {
      window.alert("No se ha podido comprobar el entrenamiento. No se descarta nada.");
      return;
    }
    if (!mine()) return;
    if (found === "exists") {
      window.alert("Ese entrenamiento existe. Ábrelo para enviar los cambios o resolver sus avisos.");
      return;
    }
    setReview({ sessionId, seen: contents(loadQueue(userId, sessionId)) });
  };

  /** Solo se descarta exactamente lo que se ha enseñado. */
  const discard = async (sessionId: string, seen: string) => {
    if (!mine()) return;
    let changed = false;
    const unchanged = () => {
      if (!mine()) return false;
      const now = readQueue(userId, sessionId);
      changed = now === null || contents(now) !== seen;
      return !changed;
    };
    const result = await discardPending(userId, sessionId, undefined, undefined, unchanged);
    if (result === true) {
      setReview(null);
      setPending(pendingSessions(userId));
    } else if (mine() && result === "not_saved") {
      window.alert("Este dispositivo no ha dejado borrarlos: siguen pendientes. Inténtalo otra vez.");
    } else if (mine() && changed) {
      setReview({ sessionId, seen: contents(loadQueue(userId, sessionId)) });
      setPending(pendingSessions(userId));
      window.alert("Los cambios pendientes han cambiado. Revísalos otra vez.");
    } else if (mine()) {
      window.alert("Ese entrenamiento está abierto en otra pestaña. Resuélvelo allí.");
    }
  };

  const waiting = pending.map(({ sessionId, changes }) => (
    <div key={sessionId} className="card flex flex-col gap-2 border-danger p-4">
      <Link href={`/entrenar/${sessionId}`} className="flex min-h-10 items-center gap-3">
        <CloudUpload aria-hidden className="shrink-0 text-danger" />
        <span className="font-semibold">
          Tienes {changes} {changes === 1 ? "cambio" : "cambios"} sin enviar. Toca para guardarlos.
        </span>
      </Link>
      {review?.sessionId === sessionId ? (
        <div className="flex flex-col gap-2 text-sm">
          <p>Ese entrenamiento ya no existe. Esto es lo que se perderá:</p>
          <ul className="flex flex-col gap-1 break-words">
            {describePending(loadQueue(userId, sessionId)).map((line) => (
              <li key={line.op}>
                <strong>{line.title}:</strong> {line.mine}
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => discard(sessionId, review.seen)} className="btn text-danger">
              Sí, descartarlo todo
            </button>
            <button type="button" onClick={() => setReview(null)} className="btn">
              Conservarlo
            </button>
          </div>
        </div>
      ) : (
        // Salida si ese entrenamiento ya no existe.
        <button
          type="button"
          onClick={() => check(sessionId)}
          className="self-start text-sm text-muted underline"
        >
          Descartar
        </button>
      )}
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
        const refused = () => {
          if (!isElsewhere(userId)) return false;
          event.preventDefault();
          window.alert("Esta pantalla es de otra cuenta. Recarga la página.");
          return true;
        };
        if (refused()) return;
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
        if (changes && !window.confirm(message)) {
          event.preventDefault();
          return;
        }
        // La cuenta puede haber cambiado mientras se preguntaba.
        if (refused()) return;
        if (lost) allowLeave(userId);
        // Sin sesión no debe quedar el entrenamiento a la vista en el modo sin conexión.
        closeAccount();
      }}
    >
      <input type="hidden" name={OWNER_FIELD} value={userId} />
      <button type="submit" className="btn">
        Cerrar sesión
      </button>
    </form>
  );
}
