"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { loadWorkout, saveChange, type SaveResult } from "./actions";
import {
  acknowledge,
  applyQueue,
  canStore,
  damagedQueue,
  discardDamaged,
  enqueue,
  keyOf,
  loadQueue,
  lockName,
  saveQueue,
  type Change,
} from "./queue";
import { createRetry, failureKind, RETRY_TICK_MS, saveState, type Problem } from "./retry";
import { useTabLock } from "./tab-lock";
import type { ExerciseRow, SetRow, Workout } from "./types";

const setData = (set: SetRow) => ({
  session_exercise_id: set.exerciseRowId,
  weight_kg: set.weight,
  reps: set.reps,
  rir: set.rir,
  rpe: set.rpe,
  is_warmup: set.warmup,
  is_completed: set.completed,
  completed_at: set.completedAt,
  rest_ends_at: set.restEndsAt,
});

const exerciseData = (exercise: ExerciseRow) => ({
  exercise_id: exercise.exerciseId,
  target_sets: exercise.targetSets,
  target_reps_min: exercise.repsMin,
  target_reps_max: exercise.repsMax,
  target_weight_kg: exercise.targetWeight,
  target_rir: exercise.targetRir,
  target_rpe: exercise.targetRpe,
  rest_seconds: exercise.restSeconds,
  notes: exercise.notes,
});

function withVersion(workout: Workout, change: Change, version: number): Workout {
  const bump = <T extends { id: string }>(list: T[]) =>
    list.map((item) => (item.id === change.id ? { ...item, version } : item));
  if (change.kind === "set") return { ...workout, sets: bump(workout.sets) };
  if (change.kind === "exercise") return { ...workout, exercises: bump(workout.exercises) };
  return workout;
}

/**
 * Estado de un entrenamiento. Cada cambio se guarda primero en este dispositivo y
 * después se envía; solo se borra de la cola cuando el servidor lo confirma.
 */
export function useWorkout(userId: string, initial: Workout, historyMode = false) {
  const sessionId = initial.session.id;
  const [workout, setWorkout] = useState(initial);
  const [queue, setQueue] = useState<Change[]>([]);
  const [problem, setProblem] = useState<Problem | null>(null);
  /** El servidor ha respondido desde que se abrió la pantalla o volvió la conexión. */
  const [verified, setVerified] = useState(false);
  const [sending, setSending] = useState(false);
  const [storageOk, setStorageOk] = useState(true);
  const [damaged, setDamaged] = useState(false);
  const [gaveUp, setGaveUp] = useState(false);
  const running = useRef<Promise<boolean> | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const confirmed = useRef(0);
  const locked = useRef(false);
  const [retry] = useState(createRetry);
  const { state: tab, mine, take: takeOver } = useTabLock(lockName(sessionId));
  const owner = tab === "mine";

  const read = useCallback(() => loadQueue(userId, sessionId), [userId, sessionId]);

  const update = useCallback(
    (change: (queue: Change[]) => Change[]) => {
      // Sin el turno, la cola es de otra pestaña: no se toca.
      if (!mine.current) return;
      const next = change(read());
      setStorageOk(saveQueue(userId, sessionId, next));
      setQueue(next);
    },
    [read, userId, sessionId, mine],
  );

  const send = useCallback(async () => {
    for (;;) {
      // Si otra pestaña ha tomado el relevo, es ella la que envía.
      if (!mine.current) return false;
      const change = read().find((c) => !c.conflict);
      if (!change) return read().length === 0;
      update((q) => q.map((c) => (c.op === change.op ? { ...c, sent: true } : c)));

      let result: SaveResult;
      try {
        result = await saveChange(userId, sessionId, change);
      } catch (error) {
        const kind = failureKind(error, navigator.onLine);
        retry.failed(kind);
        setGaveUp(retry.stopped);
        setProblem(kind);
        return false;
      }
      // Otra pestaña tomó el relevo mientras se esperaba: la respuesta ya no es
      // cosa nuestra. La otra reenvía el cambio y el servidor no lo duplica.
      if (!mine.current) return false;
      if (result.result === "wrong_user" || result.result === "error") {
        retry.failed(result.result === "error" && !result.permanent ? "error" : "permanent");
        setGaveUp(retry.stopped);
        setProblem(result.result);
        return false;
      }
      retry.reset();
      setGaveUp(false);
      setProblem(null);
      setVerified(true);
      confirmed.current++;
      if (result.result === "conflict") {
        const { reason } = result;
        update((q) => q.map((c) => (keyOf(c) === keyOf(change) ? { ...c, conflict: reason } : c)));
      } else {
        const { version } = result;
        update((q) => acknowledge(q, change, version));
        if (version) setWorkout((w) => withVersion(w, change, version));
      }
    }
  }, [read, update, userId, sessionId, mine, retry]);

  /** Envía lo pendiente. Devuelve true solo si no queda nada sin guardar. */
  const flush = useCallback((): Promise<boolean> => {
    window.clearTimeout(timer.current);
    if (!running.current) {
      setSending(true);
      running.current = send().finally(() => {
        running.current = null;
        setSending(false);
      });
    }
    return running.current;
  }, [send]);

  /** Vuelve a leer el servidor (otro dispositivo) sin perder lo pendiente. */
  const refresh = useCallback(async () => {
    const before = confirmed.current;
    try {
      const fresh = await loadWorkout(sessionId);
      // El servidor ha respondido: ya hay conexión.
      setVerified(true);
      setProblem((current) =>
        current === "offline" || (current === "error" && !read().length) ? null : current,
      );
      const stale = before !== confirmed.current || running.current !== null;
      setWorkout((w) =>
        stale
          ? { ...w, session: { ...fresh.session, notes: w.session.notes } }
          : applyQueue(fresh, read()),
      );
    } catch (error) {
      // Se sigue con lo que hay, pero sin dar a entender que está al día.
      const kind = failureKind(error, navigator.onLine);
      setProblem((current) => current ?? kind);
    }
  }, [read, sessionId]);

  useEffect(() => {
    if (!owner) return;
    const sync = async () => {
      await flush();
      await refresh();
    };
    // Al abrir: recuperar lo pendiente de este dispositivo y enviarlo.
    const start = window.setTimeout(() => {
      const saved = read();
      // Puede venir de otra pestaña: hasta que responda el servidor no se sabe.
      setVerified(false);
      setStorageOk(canStore());
      setDamaged(damagedQueue(userId, sessionId) !== null);
      setQueue(saved);
      setWorkout((w) => applyQueue(w, saved));
      // Abierto ya sin red: no habrá evento "offline" que lo avise.
      if (!navigator.onLine) setProblem("offline");
      void sync();
    }, 0);
    const online = () => {
      retry.reset();
      setGaveUp(false);
      setProblem(null);
      setVerified(false);
      void sync();
    };
    const offline = () => setProblem("offline");
    const visible = () => {
      if (document.visibilityState === "visible") void sync();
    };
    window.addEventListener("online", online);
    window.addEventListener("offline", offline);
    document.addEventListener("visibilitychange", visible);
    const pending = window.setInterval(() => {
      if (read().some((c) => !c.conflict) && retry.tick()) void flush();
    }, RETRY_TICK_MS);
    return () => {
      window.clearTimeout(start);
      window.clearInterval(pending);
      window.removeEventListener("online", online);
      window.removeEventListener("offline", offline);
      document.removeEventListener("visibilitychange", visible);
    };
  }, [owner, flush, read, refresh, userId, sessionId, retry]);

  // Sin copia local, salir de la página perdería los cambios: que el navegador pregunte.
  const unsafe = !storageOk && queue.length > 0;
  useEffect(() => {
    if (!unsafe) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [unsafe]);

  const push = useCallback(
    (change: Omit<Change, "op" | "prior" | "history">) => {
      if (locked.current || !mine.current) return;
      const full: Change = {
        ...change,
        op: crypto.randomUUID(),
        prior: [],
        history: historyMode || undefined,
      };
      update((q) => enqueue(q, full));
      setWorkout((w) => applyQueue(w, [full]));
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => void flush(), 600);
    },
    [update, flush, historyMode, mine],
  );

  return {
    workout,
    queue,
    storageOk,
    /** "other": se está editando en otra pestaña. */
    tab,
    takeOver,
    /** Hubo cambios guardados que no se pueden leer. */
    damaged,
    /** Lo mismo, mirándolo ahora. */
    checkDamaged: () => {
      const found = damagedQueue(userId, sessionId) !== null;
      setDamaged(found);
      return found;
    },
    discardDamaged: () => {
      discardDamaged(userId, sessionId);
      setDamaged(false);
    },
    state: saveState({ problem, sending, pending: queue.length, verified, damaged }),
    flush,
    /** Ha dejado de reintentar solo; lo pendiente sigue guardado. */
    gaveUp,
    retryNow: () => {
      retry.reset();
      setGaveUp(false);
      void flush();
    },
    refresh,
    /** Cambios que el servidor aún no ha confirmado. */
    pending: () => read().length,
    /** Mientras se finaliza o cancela no entra ningún cambio nuevo. */
    lock: (value: boolean) => {
      locked.current = value;
    },
    saveSet: (set: SetRow) =>
      push({ kind: "set", id: set.id, base: set.version, data: setData(set), set }),
    removeSet: (set: SetRow) =>
      push({ kind: "set_delete", id: set.id, base: set.version, data: {} }),
    saveExercise: (exercise: ExerciseRow) =>
      push({
        kind: "exercise",
        id: exercise.id,
        base: exercise.version,
        data: exerciseData(exercise),
        exercise,
      }),
    removeExercise: (exercise: ExerciseRow) =>
      push({
        kind: "exercise_delete",
        id: exercise.id,
        base: exercise.version,
        data: {
          // Lo que este dispositivo ha visto: si el servidor tiene otra cosa, avisa.
          known_versions: Object.fromEntries(
            workout.sets
              .filter((s) => s.exerciseRowId === exercise.id)
              .map((s) => [s.id, s.version]),
          ),
          known_ops: [],
        },
      }),
    reorderExercises: (ids: string[]) =>
      push({
        kind: "order",
        id: sessionId,
        base: 0,
        data: {
          ids,
          previous: [...workout.exercises].sort((a, b) => a.position - b.position).map((e) => e.id),
        },
      }),
    saveNotes: (notes: string) =>
      push({
        kind: "notes",
        id: sessionId,
        base: 0,
        data: { notes, previous: workout.session.notes },
      }),
    /** Conflicto: conservar lo escrito en este dispositivo. */
    keepMine: (change: Change) => {
      update((q) =>
        q.map((c) =>
          c.op === change.op
            ? { ...c, op: crypto.randomUUID(), force: true, conflict: undefined, sent: false }
            : c,
        ),
      );
      void flush();
    },
    /** Conflicto o error: renunciar a este cambio y ver lo que hay en el servidor. */
    discard: async (change: Change) => {
      update((q) =>
        q.filter(
          (c) =>
            c.op !== change.op &&
            !(change.kind === "exercise" && c.set?.exerciseRowId === change.id),
        ),
      );
      setProblem(null);
      await refresh();
      void flush();
    },
    clearPending: () => update(() => []),
  };
}

export type WorkoutStore = ReturnType<typeof useWorkout>;
