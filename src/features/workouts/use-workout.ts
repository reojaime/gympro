"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { loadWorkout, saveChange, type SaveResult } from "./actions";
import { mineResolution } from "./conflicts";
import {
  acknowledge,
  applyQueue,
  asSent,
  canDiscard,
  canStore,
  damagedQueue,
  discardChange,
  discardDamaged,
  discardScope,
  enqueue,
  loadQueue,
  lockName,
  nextToSend,
  onlyHere,
  readQueue,
  reject,
  rememberedQueue,
  removeStored,
  restore,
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

/** Lo que hay en el servidor de un entrenamiento que ya no existe. */
const nothing = ({ session }: Workout): Workout => ({
  session: { ...session, notes: "" },
  exercises: [],
  sets: [],
});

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
  /** Cambios que no se pudieron apuntar; `unnoted` hasta que la persona lo lea. */
  const [refused, setRefused] = useState(0);
  const [unnoted, setUnnoted] = useState(false);
  const running = useRef<Promise<boolean> | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const confirmed = useRef(0);
  const locked = useRef(false);
  /** Lo que había guardado al tomar el turno ya cuenta como enviado. */
  const adopted = useRef(false);
  /** Se descartó algo y la pantalla aún no refleja lo que hay en el servidor. */
  const outdated = useRef(false);
  /** Lecturas pedidas y la última que ya ha contestado: lo más viejo no la pisa. */
  const reads = useRef(0);
  const applied = useRef(0);
  /** Tarjetas que se rehacen: un formulario abierto no conserva lo descartado. */
  const [redone, setRedone] = useState<Record<string, number>>({});
  /** Descartes que esperan la lectura del servidor. */
  const discarding = useRef(new Set<string>());
  const [retry] = useState(createRetry);
  const { state: tab, mine } = useTabLock(lockName(sessionId));
  const owner = tab === "mine";

  /**
   * Lo pendiente, o null si no se ha podido leer (que no es lo mismo que no haber
   * nada). La primera lectura buena desde que se tiene el turno da lo guardado por
   * enviado (pudo salir antes: no se toca) y lo pone en pantalla.
   */
  const read = useCallback(() => {
    const saved = readQueue(userId, sessionId);
    if (saved === null) return null;
    setProblem((current) => (current === "unreadable" ? null : current));
    if (adopted.current || !mine.current) return saved;
    adopted.current = true;
    const next = asSent(saved);
    if (saved.some((c, i) => c !== next[i])) setStorageOk(saveQueue(userId, sessionId, next));
    setQueue(next);
    setDamaged(damagedQueue(userId, sessionId) !== null);
    setWorkout((w) => applyQueue(w, next));
    return next;
  }, [userId, sessionId, mine]);
  const lastKnown = useCallback(() => loadQueue(userId, sessionId), [userId, sessionId]);
  /**
   * Cambia la cola. Devuelve false si no se ha hecho: sin poder leer lo guardado no
   * se apunta nada nuevo. La respuesta del servidor (`answered`) sí se aplica, sobre
   * lo que se envió.
   */
  const update = useCallback(
    (change: (queue: Change[]) => Change[], answered = false) => {
      // La pestaña que no tiene el turno no toca la cola.
      if (!mine.current) return false;
      const before = read() ?? (answered ? rememberedQueue(userId, sessionId) : null);
      if (before === null) {
        setProblem("unreadable");
        return false;
      }
      setStorageOk(saveQueue(userId, sessionId, change(before)));
      setQueue(read() ?? rememberedQueue(userId, sessionId));
      return true;
    },
    [read, userId, sessionId, mine],
  );

  /** Quita entradas solo si queda escrito; si no, false y no cambia nada. */
  const remove = useCallback(
    (change: (queue: Change[]) => Change[]) => {
      if (!mine.current || read() === null) return false;
      const done = removeStored(userId, sessionId, change);
      setQueue(read() ?? rememberedQueue(userId, sessionId));
      if (done) setStorageOk(!onlyHere(userId, sessionId));
      return done;
    },
    [read, userId, sessionId, mine],
  );

  const send = useCallback(async () => {
    for (;;) {
      // Si otra pestaña ha tomado el relevo, es ella la que envía.
      if (!mine.current) return false;
      const current = read();
      if (current === null) {
        setProblem("unreadable");
        return false;
      }
      const change = nextToSend(current);
      if (!change) return current.length === 0;
      // Sin red no se intenta: así consta que no ha salido.
      if (!navigator.onLine) {
        retry.failed("offline");
        setProblem("offline");
        return false;
      }
      if (!update((q) => q.map((c) => (c.op === change.op ? { ...c, sent: true } : c)))) {
        return false;
      }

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
      if (result.result === "error" && result.permanent) {
        // No se aplicó. Si detrás hay algo más nuevo de la misma fila, sale eso.
        update((q) => reject(q, change, null), true);
        if (!lastKnown().some((c) => c.op === change.op)) continue;
      }
      if (result.result === "wrong_user" || result.result === "error") {
        retry.failed(result.result === "error" && !result.permanent ? "error" : "permanent");
        setGaveUp(retry.stopped);
        setProblem(result.result);
        return false;
      }
      retry.reset();
      setGaveUp(false);
      setProblem(null);
      if (!outdated.current) setVerified(true);
      confirmed.current++;
      if (result.result === "conflict") {
        const { reason } = result;
        update((q) => reject(q, change, reason), true);
      } else {
        const { version } = result;
        update((q) => acknowledge(q, change, version), true);
        if (version) setWorkout((w) => withVersion(w, change, version));
      }
    }
  }, [read, lastKnown, update, userId, sessionId, mine, retry]);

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
    const turn = ++reads.current;
    const before = confirmed.current;
    try {
      const fresh = await loadWorkout(sessionId);
      // Ya se ha contestado a una pedida después: esta llega atrasada.
      if (turn < applied.current) return;
      applied.current = turn;
      // El servidor ha respondido: ya hay conexión.
      setProblem((current) =>
        current === "offline" || (current === "error" && read()?.length === 0) ? null : current,
      );
      const pending = read();
      const stale = before !== confirmed.current || running.current !== null || pending === null;
      if (!stale) outdated.current = false;
      setVerified(!outdated.current);
      setWorkout((w) =>
        stale
          ? { ...w, session: { ...fresh.session, notes: w.session.notes } }
          : applyQueue(fresh, pending),
      );
    } catch (error) {
      if (turn < applied.current) return;
      applied.current = turn;
      // Se sigue con lo que hay, pero sin dar a entender que está al día.
      const kind = failureKind(error, navigator.onLine);
      setProblem((current) => current ?? kind);
    }
  }, [read, sessionId]);

  /**
   * Renunciar a este cambio (solo a él) y volver a lo que hay en el servidor. Primero
   * se lee: sin saber a qué se vuelve, o si no queda escrito, no se descarta nada.
   */
  const giveUp = useCallback(
    async (change: Change) => {
      const keep = (why: string) => window.alert(`No se ha descartado nada: ${why}`);
      const before = read();
      if (before === null) {
        setProblem("unreadable");
        return;
      }
      const target = before.find((c) => c.op === change.op) ?? change;
      if (!canDiscard(target)) return;
      const scope = discardScope(before, target);
      /** null: el entrenamiento ya no existe y no hay nada que leer. */
      let saved: Workout | null = null;
      if (target.conflict !== "session_missing") {
        try {
          saved = await loadWorkout(sessionId);
        } catch {
          if (mine.current) {
            keep("antes hay que ver lo que está guardado en la nube y no se ha podido. Tu cambio sigue pendiente.");
          }
          return;
        }
      }
      // Se ha salido de la pantalla mientras se consultaba.
      if (!mine.current) return;
      const now = read();
      if (now === null) {
        keep("este dispositivo no deja leer lo pendiente. Tu cambio sigue pendiente.");
        return;
      }
      const current = now.find((c) => c.op === change.op);
      if (!current || !canDiscard(current) || discardScope(now, current) !== scope) {
        keep("ha cambiado mientras se consultaba. Revísalo.");
        return;
      }
      if (!remove((q) => discardChange(q, change.op))) {
        keep("este dispositivo no ha dejado guardarlo y volvería a aparecer. Tu cambio sigue pendiente.");
        return;
      }
      const left = lastKnown();
      setWorkout((w) => restore(w, saved ?? nothing(w), current, left));
      if (current.kind === "exercise") {
        setRedone((all) => ({ ...all, [current.id]: (all[current.id] ?? 0) + 1 }));
      }
      setProblem(null);
      outdated.current = true;
      setVerified(false);
      await refresh();
      void flush();
    },
    [read, remove, lastKnown, refresh, flush, sessionId, mine],
  );

  useEffect(() => {
    if (!owner) return;
    const sync = async () => {
      await flush();
      await refresh();
    };
    // Al abrir: recuperar lo pendiente de este dispositivo y enviarlo.
    const start = window.setTimeout(() => {
      // Puede venir de otra pestaña: hasta que responda el servidor no se sabe.
      setVerified(false);
      setStorageOk(canStore());
      if (read() === null) setProblem("unreadable");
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
      const current = read();
      if (current === null) setProblem("unreadable");
      else if (nextToSend(current) && retry.tick()) void flush();
      else if (outdated.current && navigator.onLine) void refresh();
    }, RETRY_TICK_MS);
    return () => {
      adopted.current = false;
      window.clearTimeout(start);
      window.clearInterval(pending);
      window.removeEventListener("online", online);
      window.removeEventListener("offline", offline);
      document.removeEventListener("visibilitychange", visible);
    };
  }, [owner, flush, read, refresh, retry]);

  // Sin copia local, salir de la página perdería los cambios: que el navegador pregunte.
  const unsafe = !storageOk && queue.length > 0;
  useEffect(() => {
    if (!unsafe) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [unsafe]);

  // true indica que la cola local aceptó el cambio, incluso si solo está en memoria.
  // La confirmación del servidor sigue dependiendo de flush.
  const push = useCallback(
    (change: Omit<Change, "op" | "prior" | "history">) => {
      if (locked.current || !mine.current) return false;
      const full: Change = {
        ...change,
        op: crypto.randomUUID(),
        prior: [],
        history: historyMode || undefined,
      };
      // Lo que no se apunta tampoco se enseña como hecho.
      if (!update((q) => enqueue(q, full))) {
        setRefused((n) => n + 1);
        setUnnoted(true);
        return false;
      }
      setWorkout((w) => applyQueue(w, [full]));
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => void flush(), 600);
      return true;
    },
    [update, flush, historyMode, mine],
  );

  return {
    workout,
    queue,
    storageOk,
    /** "other": se está editando en otra pestaña. */
    tab,
    /** Hubo cambios guardados que no se pueden leer. */
    damaged,
    /** Lo mismo, mirándolo ahora. */
    checkDamaged: () => {
      const found = damagedQueue(userId, sessionId) !== null;
      setDamaged(found);
      return found;
    },
    discardDamaged: () => {
      if (discardDamaged(userId, sessionId)) setDamaged(false);
      else window.alert("No se han podido borrar: siguen en este dispositivo.");
    },
    state: saveState({ problem, sending, pending: queue.length, verified, damaged }),
    flush,
    /** Solo descartar las opciones en conflicto reinicia la tarjeta afectada. */
    cardKey: (exerciseId: string) => `${exerciseId}:${redone[exerciseId] ?? 0}`,
    /** Cuántos cambios se han rechazado. */
    refused,
    /** Hay un rechazo que la persona aún no ha dado por leído. */
    unnoted,
    dismissUnnoted: () => setUnnoted(false),
    /** Ha dejado de reintentar solo; lo pendiente sigue guardado. */
    gaveUp,
    retryNow: () => {
      retry.reset();
      setGaveUp(false);
      void flush();
    },
    refresh,
    /** Cambios que el servidor aún no ha confirmado; null si no se pueden leer. */
    pending: () => read()?.length ?? null,
    /** Mientras se finaliza o cancela no entra ningún cambio nuevo. */
    lock: (value: boolean) => {
      locked.current = value;
    },
    saveSet: (set: SetRow) =>
      push({ kind: "set", id: set.id, base: set.version, data: setData(set), set }),
    removeSet: (set: SetRow) =>
      push({
        kind: "set_delete",
        id: set.id,
        base: set.version,
        data: {},
        exerciseRowId: set.exerciseRowId,
      }),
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
    /** Conflicto: conservar lo propio sobre lo que se ha enseñado del servidor. */
    keepMine: (change: Change, saved: Workout) => {
      read();
      const next = mineResolution(change, saved, lastKnown());
      if (!next) return;
      if (next !== "drop") {
        if (!update((q) => q.map((c) => (c.op === change.op ? next : c)))) return;
      } else if (
        // No queda nada que enviar. Como todo lo que se quita, solo si queda escrito.
        !remove((q) => {
          const rest = q.filter((c) => c.op !== change.op);
          // Sin ejercicio en el servidor, sus series pendientes tampoco tienen dónde ir.
          return change.kind === "exercise_delete"
            ? rest.filter((c) => c.set?.exerciseRowId !== change.id)
            : rest;
        })
      ) {
        window.alert("No se ha quitado: este dispositivo no ha dejado guardarlo. Sigue pendiente.");
        return;
      }
      // Una serie recreada cambia de identificador: la de antes se quita de la vista.
      if (next !== "drop" && next.id !== change.id) {
        setWorkout((w) =>
          applyQueue({ ...w, sets: w.sets.filter((s) => s.id !== change.id) }, [next]),
        );
      }
      void flush().then(() => refresh());
    },
    discard: async (change: Change) => {
      // Un segundo toque mientras se consulta no hace nada.
      if (discarding.current.has(change.op)) return;
      discarding.current.add(change.op);
      try {
        await giveUp(change);
      } finally {
        discarding.current.delete(change.op);
      }
    },
    /** Cancelado en el servidor: lo pendiente ya no tiene dónde ir. */
    clearPending: () => {
      if (mine.current && !remove(() => [])) {
        window.alert(
          "Este dispositivo no ha dejado borrar lo que estaba sin enviar. Sigue apuntado y tendrás que decidir qué hacer con ello.",
        );
      }
    },
  };
}

export type WorkoutStore = ReturnType<typeof useWorkout>;
