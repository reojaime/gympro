"use client";

import { Pause, Play, Plus, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";
import { loadSetups } from "@/features/exercises/actions";
import { filterExercises, MUSCLES, type Exercise } from "@/features/exercises/catalog";
import { clearSnapshot, isElsewhere, saveSnapshot } from "@/features/offline/snapshot";
import { loadExerciseHistory, setWorkoutStatus } from "./actions";
import { ExerciseCard } from "./exercise-card";
import { clock, elapsedSeconds, historyOf, setsOfExercise, totals } from "./records";
import { RestTimer } from "./rest-timer";
import { SyncStatus } from "./sync-status";
import type { History, Session, Status, Workout } from "./types";
import { useWorkout } from "./use-workout";

/** Avisa cuando otra pestaña cierra la sesión o entra con otra cuenta. */
function watchAccount(changed: () => void) {
  // La propia pestaña no recibe "storage": al abrir se vuelve a mirar una vez.
  const first = window.setTimeout(changed, 0);
  window.addEventListener("storage", changed);
  document.addEventListener("visibilitychange", changed);
  return () => {
    window.clearTimeout(first);
    window.removeEventListener("storage", changed);
    document.removeEventListener("visibilitychange", changed);
  };
}

export function Logger({
  userId,
  initial,
  history,
  library,
  setups: initialSetups = {},
  historyMode = false,
  noNav = false,
}: {
  userId: string;
  initial: Workout;
  history: History;
  library: Exercise[];
  /** Ajustes de máquina por ejercicio. null: no se han podido leer. */
  setups?: Record<string, string> | null;
  /** Corregir un entrenamiento ya terminado. */
  historyMode?: boolean;
  /** La pantalla sin conexión no tiene barra de navegación. */
  noNav?: boolean;
}) {
  const store = useWorkout(userId, initial, historyMode);
  const router = useRouter();
  const [past, setPast] = useState(history);
  const [setups, setSetups] = useState(initialSetups);
  const [adding, setAdding] = useState(false);
  const [confirm, setConfirm] = useState<"completed" | "cancelled" | null>(null);
  const [busy, setBusy] = useState(false);
  const [closing, setClosing] = useState(false);
  const [error, setError] = useState("");
  const [copyFailed, setCopyFailed] = useState(false);
  const elsewhere = useSyncExternalStore(
    watchAccount,
    () => isElsewhere(userId),
    () => false,
  );
  const { session, sets } = store.workout;
  const exercises = [...store.workout.exercises].sort((a, b) => a.position - b.position);
  const paused = session.status === "paused";
  const summary = totals(exercises, sets);

  // Al volver a la aplicación o recuperar Internet, los ajustes de máquina al día.
  useEffect(() => {
    const update = () => {
      if (document.visibilityState !== "visible") return;
      loadSetups(userId).then(
        (fresh) => fresh && setSetups(fresh),
        () => {}, // Sin conexión: se queda con los que hay.
      );
    };
    window.addEventListener("online", update);
    document.addEventListener("visibilitychange", update);
    return () => {
      window.removeEventListener("online", update);
      document.removeEventListener("visibilitychange", update);
    };
  }, [userId]);

  // Copia en el dispositivo para poder seguir este entrenamiento sin Internet.
  const { workout, tab } = store;
  useEffect(() => {
    if (historyMode || tab !== "mine" || elsewhere) return;
    const copied = saveSnapshot({
      userId,
      workout,
      history: past,
      library,
      setups: setups ?? undefined,
    });
    queueMicrotask(() => setCopyFailed(!copied));
  }, [historyMode, tab, elsewhere, userId, workout, past, library, setups]);

  // El descanso vigente es el de la última serie completada.
  const resting = sets
    .filter((s) => s.completed && s.completedAt)
    .sort((a, b) => b.completedAt!.localeCompare(a.completedAt!))[0];

  const addExercise = async (exercise: Exercise) => {
    setAdding(false);
    const id = crypto.randomUUID();
    store.saveExercise({
      id,
      exerciseId: exercise.id,
      name: exercise.name,
      loadType: exercise.load_type,
      position: Math.max(-1, ...exercises.map((e) => e.position)) + 1,
      targetSets: null,
      repsMin: null,
      repsMax: null,
      targetWeight: null,
      targetRir: null,
      targetRpe: null,
      restSeconds: 90,
      notes: "",
      version: 0,
    });
    store.saveSet({
      id: crypto.randomUUID(),
      exerciseRowId: id,
      position: 0,
      weight: null,
      reps: null,
      rir: null,
      rpe: null,
      warmup: false,
      completed: false,
      completedAt: null,
      restEndsAt: null,
      version: 0,
    });
    try {
      const found = await loadExerciseHistory(
        userId,
        exercise.id,
        historyMode ? session.startedAt : undefined,
      );
      setPast((current) => ({
        bests: [...current.bests.filter((b) => b.exercise !== exercise.id), ...found.bests],
        sessions: [
          ...current.sessions.filter((s) => s.exercise !== exercise.id),
          ...found.sessions,
        ],
      }));
    } catch {
      // Sin conexión: el ejercicio se puede registrar igual.
    }
  };

  const move = (index: number, step: -1 | 1) => {
    const ids = exercises.map((e) => e.id);
    [ids[index], ids[index + step]] = [ids[index + step], ids[index]];
    store.reorderExercises(ids);
  };

  /** Bloquea o libera la edición mientras se cierra el entrenamiento. */
  const lockEditing = (value: boolean) => {
    store.lock(value);
    setClosing(value);
  };

  /** Envía todo y comprueba que de verdad no queda nada. */
  const everythingSaved = async () => (await store.flush()) && store.pending() === 0;

  /** Con datos ilegibles en el dispositivo no se cierra sin que la persona lo confirme. */
  const damagedAccepted = () =>
    !store.checkDamaged() ||
    window.confirm(
      "Hay cambios guardados en este dispositivo que no se pueden leer y NO se han enviado. Revisa que estén todas tus series.\n\n¿Ya lo has revisado y quieres terminar sin esos cambios?",
    );

  const changeStatus = async (status: Status) => {
    const closes = status === "completed" || status === "cancelled";
    let left = false;
    setBusy(true);
    setError("");
    if (closes) lockEditing(true);
    try {
      if (status === "completed" && !(await everythingSaved())) {
        setError(
          "Aún hay cambios sin guardar. Recupera la conexión o resuelve los avisos de arriba antes de finalizar.",
        );
        return;
      }
      if (status === "completed" && !damagedAccepted()) {
        setError("No se ha finalizado. Revisa el entrenamiento y vuelve a intentarlo.");
        return;
      }
      const result = await setWorkoutStatus(session.id, status);
      if (!result.ok) {
        setError(result.message);
        return;
      }
      if (status === "cancelled") store.clearPending();
      if (closes) {
        left = true;
        clearSnapshot();
        router.replace(`/entrenar/${session.id}?fin=1`);
        router.refresh();
      } else {
        await store.refresh();
      }
    } catch {
      setError("Sin conexión: no se ha podido confirmar. El entrenamiento sigue como estaba.");
    } finally {
      // Si se ha cerrado, la pantalla sigue bloqueada hasta que carga el resumen.
      if (!left) {
        lockEditing(false);
        setBusy(false);
      }
    }
  };

  const finishCorrection = async () => {
    setBusy(true);
    setError("");
    lockEditing(true);
    if (!(await everythingSaved())) {
      setError("Aún hay cambios sin guardar. Revisa los avisos de arriba.");
    } else if (damagedAccepted()) {
      router.push(`/entrenar/${session.id}`);
      router.refresh();
      return;
    }
    lockEditing(false);
    setBusy(false);
  };

  if (elsewhere) {
    return (
      <div className="card mx-auto flex w-full max-w-md flex-col gap-3 p-6 text-center">
        <h1 className="text-xl font-black">Esta sesión ya no está abierta</h1>
        <p className="text-muted">
          Se ha cerrado sesión o ha entrado otra cuenta en este dispositivo. Lo que no se hubiera
          enviado sigue guardado y se enviará al volver a entrar con la cuenta de antes.
        </p>
        <a href="/inicio" className="btn btn-primary">
          Continuar
        </a>
      </div>
    );
  }

  if (store.tab === "unsupported") {
    return (
      <div className="card mx-auto flex w-full max-w-md flex-col gap-3 p-6 text-center">
        <h1 className="text-xl font-black">Actualiza el navegador</h1>
        <p className="text-muted">
          Este navegador es demasiado antiguo para apuntar entrenamientos sin riesgo de perder
          series. Actualiza el móvil o abre GYMPRO con Safari o Chrome al día.
        </p>
      </div>
    );
  }

  if (store.tab === "other") {
    return (
      <div className="card mx-auto flex w-full max-w-md flex-col gap-3 p-6 text-center">
        <h1 className="text-xl font-black">Abierto en otra pestaña</h1>
        <p className="text-muted">
          Para que no se pierdan cambios, este entrenamiento solo se puede editar en una pestaña a
          la vez.
        </p>
        <button type="button" onClick={store.takeOver} className="btn btn-primary">
          Usar en esta pestaña
        </button>
      </div>
    );
  }

  const blocked = closing || store.tab === "waiting";

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-3 pb-20">
      <header className="flex items-start gap-2 sm:gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-muted">
            {historyMode ? "Corrigiendo un entrenamiento" : paused ? "En pausa" : "Entrenando"}
          </p>
          <h1 className="text-lg leading-tight font-black tracking-tight break-words min-[360px]:text-xl sm:text-2xl">
            {session.name}
          </h1>
        </div>
        {!historyMode && (
          <>
            <Elapsed session={session} />
            <button
              type="button"
              disabled={busy}
              onClick={() => void changeStatus(paused ? "active" : "paused")}
              aria-label={paused ? "Reanudar entrenamiento" : "Pausar entrenamiento"}
              className={`btn w-12 shrink-0 px-0 ${paused ? "btn-primary" : ""}`}
            >
              {paused ? <Play aria-hidden /> : <Pause aria-hidden />}
            </button>
          </>
        )}
      </header>

      <div
        inert={blocked}
        className="sticky top-0 z-[5] -mx-4 border-b border-line bg-bg px-4 py-1 md:-mx-1 md:px-1"
      >
        <SyncStatus store={store} />
      </div>

      <div inert={blocked} className={`flex flex-col gap-3 ${closing ? "opacity-60" : ""}`}>
        {paused && (
          <div className="card flex flex-col gap-2 border-accent p-4 text-center">
            <p className="font-semibold">Entrenamiento en pausa. El tiempo no cuenta.</p>
            <button
              type="button"
              disabled={busy}
              onClick={() => void changeStatus("active")}
              className="btn btn-primary"
            >
              <Play aria-hidden size={18} />
              Reanudar
            </button>
          </div>
        )}

        {copyFailed && (
          <p role="alert" className="text-sm text-danger">
            Este dispositivo no ha podido guardar la copia para abrir el entrenamiento sin
            Internet. No cierres la aplicación si te quedas sin conexión.
          </p>
        )}

        {setups === null && (
          <p role="status" className="text-sm text-muted">
            No se han podido cargar tus ajustes de máquina. Puedes entrenar con normalidad.
          </p>
        )}

        {exercises.length === 0 && (
          <p className="card p-6 text-center text-muted">Añade el primer ejercicio para empezar.</p>
        )}

        {exercises.map((exercise, index) => (
          <ExerciseCard
            key={exercise.id}
            exercise={exercise}
            sets={sets.filter((s) => s.exerciseRowId === exercise.id)}
            exerciseSets={setsOfExercise(exercises, sets, exercise.exerciseId)}
            history={historyOf(past, exercise)}
            userId={userId}
            setup={setups && (setups[exercise.exerciseId] ?? "")}
            onSetup={(setup) => setSetups((all) => ({ ...all, [exercise.exerciseId]: setup }))}
            machine={library.some(
              (e) => e.id === exercise.exerciseId && ["machine", "cable"].includes(e.equipment),
            )}
            store={store}
            historyMode={historyMode}
            position={index}
            total={exercises.length}
            onMove={(step) => move(index, step)}
          />
        ))}

        {adding ? (
          <Picker library={library} onPick={(e) => void addExercise(e)} onClose={() => setAdding(false)} />
        ) : (
          <button type="button" onClick={() => setAdding(true)} className="btn">
            <Plus aria-hidden size={20} />
            Añadir ejercicio
          </button>
        )}

        <label className="flex flex-col gap-1 font-semibold">
          Notas y sensaciones
          <textarea
            value={session.notes}
            maxLength={2000}
            rows={3}
            placeholder="¿Cómo ha ido?"
            onChange={(e) => store.saveNotes(e.target.value)}
            className="input font-normal"
          />
        </label>
      </div>

      {error && (
        <p role="alert" className="card border-danger p-3 text-sm text-danger">
          {error}
        </p>
      )}

      {historyMode ? (
        <button type="button" disabled={busy} onClick={() => void finishCorrection()} className="btn btn-primary">
          Terminar de corregir
        </button>
      ) : confirm ? (
        <div role="group" aria-labelledby="confirmar" className="card flex flex-col gap-3 p-4">
          {confirm === "completed" ? (
            <>
              <p id="confirmar" className="text-lg font-bold">¿Finalizar el entrenamiento?</p>
              <p className="text-sm text-muted">
                {summary.sets} {summary.sets === 1 ? "serie hecha" : "series hechas"}.
                {summary.pending > 0 &&
                  ` Quedan ${summary.pending} sin completar: no contarán en el historial ni en los récords.`}
              </p>
              {store.queue.length > 0 && (
                <p className="text-sm text-danger">
                  Hay cambios pendientes: se guardarán antes de finalizar.
                </p>
              )}
            </>
          ) : (
            <>
              <p id="confirmar" className="text-lg font-bold">¿Cancelar el entrenamiento?</p>
              <p className="text-sm text-muted">
                No contará en el historial ni en los récords.
              </p>
              {store.queue.length > 0 && (
                <p className="text-sm text-danger">
                  {store.queue.length === 1
                    ? "Hay 1 cambio sin enviar: se descartará y no se podrá recuperar."
                    : `Hay ${store.queue.length} cambios sin enviar: se descartarán y no se podrán recuperar.`}
                </p>
              )}
            </>
          )}
          <button
            type="button"
            disabled={busy}
            onClick={() => void changeStatus(confirm)}
            className={`btn ${confirm === "completed" ? "btn-primary" : "text-danger"}`}
          >
            {busy ? "Guardando…" : confirm === "completed" ? "Sí, finalizar" : "Sí, cancelarlo"}
          </button>
          {/* El foco entra en la pregunta, sobre la opción que no cambia nada. */}
          <button type="button" autoFocus disabled={busy} onClick={() => setConfirm(null)} className="btn">
            Seguir entrenando
          </button>
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          <button type="button" onClick={() => setConfirm("completed")} className="btn btn-primary">
            Finalizar entrenamiento
          </button>
          <button type="button" onClick={() => setConfirm("cancelled")} className="btn text-muted">
            Cancelar entrenamiento
          </button>
        </div>
      )}

      {!historyMode && !paused && resting?.restEndsAt && (
        <div inert={blocked}>
          <RestTimer
            noNav={noNav}
            endsAt={resting.restEndsAt}
            onAdjust={(seconds) =>
              store.saveSet({
                ...resting,
                restEndsAt: new Date(
                  Math.max(Date.now(), Date.parse(resting.restEndsAt!) + seconds * 1000),
                ).toISOString(),
              })
            }
            onClose={() => store.saveSet({ ...resting, restEndsAt: null })}
          />
        </div>
      )}
    </div>
  );
}

function Elapsed({ session }: { session: Session }) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => setNow(Date.now());
    const first = window.setTimeout(tick, 0);
    const timer = window.setInterval(tick, 1000);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(timer);
    };
  }, []);
  return (
    <p aria-label="Tiempo entrenado" className="flex h-12 items-center text-xl font-bold tabular-nums">
      {now === null ? "--:--" : clock(elapsedSeconds(session, now))}
    </p>
  );
}

function Picker({
  library,
  onPick,
  onClose,
}: {
  library: Exercise[];
  onPick: (exercise: Exercise) => void;
  onClose: () => void;
}) {
  const [query, setQuery] = useState("");
  const found = filterExercises(library, { query, muscle: "", equipment: "", favorites: false });
  return (
    <div className="card flex flex-col gap-2 p-3">
      <div className="flex gap-2">
        <input
          type="search"
          autoFocus
          aria-label="Buscar ejercicio"
          placeholder="Buscar ejercicio"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="input"
        />
        <button type="button" onClick={onClose} aria-label="Cerrar buscador" className="btn w-12 shrink-0 px-0">
          <X aria-hidden />
        </button>
      </div>
      <ul className="max-h-80 divide-y divide-line overflow-y-auto">
        {found.map((exercise) => (
          <li key={exercise.id}>
            <button
              type="button"
              onClick={() => onPick(exercise)}
              className="flex min-h-12 w-full items-center justify-between gap-3 py-2 text-left"
            >
              <span className="font-semibold">{exercise.name}</span>
              <span className="shrink-0 text-sm text-muted">{MUSCLES[exercise.primary_muscle]}</span>
            </button>
          </li>
        ))}
      </ul>
      {found.length === 0 && <p className="text-sm text-muted">No hay ejercicios con ese nombre.</p>}
    </div>
  );
}
