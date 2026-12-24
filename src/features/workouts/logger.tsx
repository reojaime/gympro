"use client";

import { Pause, Play, Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { loadSetups } from "@/features/exercises/actions";
import { readAccountMark } from "@/features/auth/account-mark";
import { filterExercises, MUSCLES, type Exercise } from "@/features/exercises/catalog";
import { ElsewhereNotice } from "@/features/offline/elsewhere-notice";
import { clearSnapshotOf, saveSnapshot } from "@/features/offline/snapshot";
import { useElsewhere } from "@/features/offline/use-elsewhere";
import { loadExerciseHistory, setWorkoutStatus } from "./actions";
import { ExerciseCard } from "./exercise-card";
import { exerciseToOpen, seriesProgress, visibleExercise } from "./progress";
import { clock, elapsedSeconds, historyOf, setsOfExercise, totals } from "./records";
import { createTapGuard } from "./repeat-tap";
import { PauseBar, RestTimer } from "./rest-timer";
import { awaitingResume, watchScreen } from "./screen";
import { SeriesBar } from "./series-bar";
import { SyncStatus } from "./sync-status";
import type { History, Session, Status, Workout } from "./types";
import { useWorkout } from "./use-workout";
import { PanelNotice, WorkoutPanel } from "./workout-panel";

type Props = {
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
};

// Con avisos largos la cabecera se desplaza para dejar accesibles todas las decisiones.
function measureBoard(header: HTMLElement | null) {
  if (!header || typeof ResizeObserver === "undefined") return;
  const root = header.ownerDocument.documentElement.style;
  const measure = () => {
    const line = header.querySelector<HTMLElement>(".board-sync");
    const height = header.offsetHeight;
    const limit = window.innerHeight * 0.4;
    // Si falla la escritura mientras se edita más abajo, mantener a la vista
    // el aviso original. Los conflictos largos siguen desplazándose completos.
    const warning = line?.querySelector<HTMLElement>('p[role="alert"]');
    const tuck = height > limit && warning
      ? Math.max(0, warning.getBoundingClientRect().top - header.getBoundingClientRect().top - 8)
      : 0;
    const scroll = height - tuck > limit;
    header.toggleAttribute("data-scroll", scroll);
    header.style.top = !scroll && tuck ? "-" + tuck + "px" : "";
    root.setProperty("--board-height", scroll ? "0px" : height - tuck + "px");
    root.setProperty("--board-tuck", scroll || tuck ? "0px" : Math.max(0, (line?.offsetTop ?? 0) - 8) + "px");
  };
  const observer = new ResizeObserver(measure);
  observer.observe(header);
  window.addEventListener("resize", measure);
  return () => {
    observer.disconnect();
    window.removeEventListener("resize", measure);
    root.removeProperty("--board-height");
    root.removeProperty("--board-tuck");
  };
}

/**
 * Si se cierra sesión o entra otra cuenta, la pantalla del entrenamiento se desmonta
 * entera: suelta el turno de la pestaña y deja de enviar y de pedir datos. Lo
 * pendiente sigue guardado en el dispositivo.
 */
export function Logger(props: Props) {
  const elsewhere = useElsewhere(props.userId);
  return elsewhere ? <ElsewhereNotice /> : <OpenWorkout {...props} />;
}

function OpenWorkout({
  userId,
  initial,
  history,
  library,
  setups: initialSetups = {},
  historyMode = false,
  noNav = false,
}: Props) {
  const store = useWorkout(userId, initial, historyMode);
  const router = useRouter();
  const [past, setPast] = useState(history);
  const [setups, setSetups] = useState(initialSetups);
  const [adding, setAdding] = useState(false);
  const [confirm, setConfirm] = useState<"completed" | "cancelled" | null>(null);
  const [draftIds, setDraftIds] = useState<string[]>([]);
  const [reviewDrafts, setReviewDrafts] = useState(false);
  const [busy, setBusy] = useState(false);
  const [closing, setClosing] = useState(false);
  const [error, setError] = useState("");
  const [copyFailed, setCopyFailed] = useState(false);
  const [repeatedTap] = useState(createTapGuard);
  const { session, sets } = store.workout;
  const exercises = [...store.workout.exercises].sort((a, b) => a.position - b.position);
  const paused = session.status === "paused";
  const summary = totals(exercises, sets);
  const drafts = exercises.filter((exercise) => draftIds.includes(exercise.id));

  // El navegador puede avisar si se intenta abandonar el documento con borradores.
  useEffect(() => {
    if (!drafts.length) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [drafts.length]);

  // Revisar también en el segundo clic: se puede editar con la pregunta ya abierta.
  const needsReview = () => {
    if (!drafts.length) return false;
    setConfirm(null);
    setReviewDrafts(true);
    return true;
  };

  // Un ejercicio abierto a la vez; los demás plegados pero montados (no se pierde lo escrito).
  // Es solo estado visual: no se guarda ni se sincroniza.
  const [openId, setOpenId] = useState<string | null>();
  const shownId = visibleExercise(exercises, sets, openId);
  // Captura antes de que la edición o el clic puedan completar la última serie.
  const keepSelection = () => {
    if (openId === undefined) setOpenId(shownId);
  };

  /** Abre un ejercicio, pliega el anterior y lo deja a la vista con el foco en su cabecera. */
  const openExercise = (id: string, review = false) => {
    setOpenId(id);
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        const toggle = document.getElementById(`ejercicio-${id}`);
        toggle?.focus({ preventScroll: true });
        toggle?.scrollIntoView({ block: "start" });
        if (review) document.getElementById(`opciones-${id}`)?.click();
      }),
    );
  };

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

  const { workout, tab, state } = store;
  // Conservar la referencia incluso si la lectura tras pausar falla o llega atrasada.
  const [beforePause, setBeforePause] = useState<number | null>(null);
  const screenBlocked = busy || awaitingResume(beforePause, session) || state === "wrong_user" ||
    store.queue.some(({ conflict }) =>
      conflict === "session_closed" || conflict === "session_cancelled" || conflict === "session_missing"
    );
  useEffect(
    () => watchScreen(userId, session.status, tab, historyMode, screenBlocked),
    [userId, session.status, tab, historyMode, screenBlocked],
  );

  // Copia en el dispositivo para poder seguir este entrenamiento sin Internet.
  useEffect(() => {
    if (historyMode || tab !== "mine") return;
    const copied = saveSnapshot({
      userId,
      workout,
      history: past,
      library,
      setups: setups ?? undefined,
    });
    queueMicrotask(() => setCopyFailed(!copied));
  }, [historyMode, tab, userId, workout, past, library, setups]);

  // El descanso vigente es el de la última serie completada.
  const resting = sets
    .filter((s) => s.completed && s.completedAt)
    .sort((a, b) => b.completedAt!.localeCompare(a.completedAt!))[0];

  const addExercise = async (exercise: Exercise) => {
    setAdding(false);
    const id = crypto.randomUUID();
    openExercise(id);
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
    if (status === "completed" && needsReview()) return;
    const closes = status === "completed" || status === "cancelled";
    const account = readAccountMark();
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
      const result = await setWorkoutStatus(userId, session.id, status);
      if (!result.ok) {
        setError(result.message);
        return;
      }
      if (status === "cancelled") store.clearPending();
      if (closes) {
        left = true;
        // Solo la suya: mientras se cerraba puede haber empezado otro, o entrado otra cuenta.
        clearSnapshotOf(session.id);
        // Si entretanto se ha salido o entrado en una cuenta, no arrastra a la pantalla de ahora.
        if (readAccountMark() !== account) return;
        router.replace(`/entrenar/${session.id}?fin=1`);
        router.refresh();
      } else {
        setBeforePause(status === "paused" ? session.pausedSeconds : null);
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
    if (needsReview()) return;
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
          la vez. Cierra la otra pestaña o ventana y esta seguirá sola.
        </p>
      </div>
    );
  }

  const blocked = closing || store.tab === "waiting";
  const progress = seriesProgress(exercises, sets, past);
  const warning = store.unnoted || !store.storageOk || store.damaged ||
    store.queue.some((change) => change.conflict) ||
    ["error", "wrong_user", "unreadable"].includes(state);
  const notice = {
    warningId: warning ? "aviso-guardado" : copyFailed ? "aviso-copia" : undefined,
    message: (
      <>
        {state === "offline" && <p role="status" className="px-4 text-sm text-danger">Sin conexión</p>}
        {!historyMode && !paused && resting?.restEndsAt && <RestNotice endsAt={resting.restEndsAt} />}
      </>
    ),
  };

  return (
    <PanelNotice value={notice}>
    <div
      data-entreno
      className="mx-auto flex w-full max-w-3xl flex-col gap-3 pb-20"
      onClickCapture={(event) => {
        if (!repeatedTap(event)) return;
        event.preventDefault();
        event.stopPropagation();
      }}
    >
      {/* El marcador: nombre, tiempo, avance por series y estado real del guardado. */}
      <header ref={measureBoard} className="board sticky top-0 z-[5] -mx-4 flex flex-col gap-1.5 rounded-b-2xl px-4 pt-2 pb-1.5 md:top-2 md:mx-0 md:rounded-2xl">
        <div className="flex items-center gap-2 sm:gap-3">
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-board-muted">
              {historyMode ? "Corrigiendo un entrenamiento" : paused ? "En pausa" : "Entrenando"}
            </p>
            <h1 title={session.name} className="line-clamp-2 text-xl leading-tight font-bold break-words">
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
        </div>
        <SeriesBar progress={progress} />
        <div className="board-sync flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
          {progress.total > 0 && (
            <p aria-hidden className="text-sm text-board-muted">
              <strong className="font-bold text-board-text">
                {progress.exercises.filter((e) => e.complete).length} de {progress.exercises.length}
              </strong>{" "}
              {progress.exercises.length === 1 ? "ejercicio" : "ejercicios"} ·{" "}
              <strong className="font-bold text-board-text">
                {progress.done} de {progress.total}
              </strong>{" "}
              {progress.total === 1 ? "serie" : "series"}
            </p>
          )}
          <div id="aviso-guardado" tabIndex={-1} inert={blocked} className="min-w-0 flex-auto">
            <SyncStatus store={store} />
          </div>
        </div>
      </header>

      <div inert={blocked} className={`flex flex-col gap-3 ${closing ? "opacity-60" : ""}`}>
        {copyFailed && (
          <p id="aviso-copia" tabIndex={-1} role="alert" className="text-sm text-danger">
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

        <div
          className="contents"
          onPointerDownCapture={keepSelection}
          onFocusCapture={keepSelection}
          onKeyDownCapture={keepSelection}
          onChangeCapture={keepSelection}
          onClickCapture={keepSelection}
        >
          {exercises.map((exercise, index) => (
            <ExerciseCard
              // Un cambio rechazado o descartado vuelve a montar los campos.
              key={store.cardKey(exercise.id)}
              setDraftIds={setDraftIds}
              hasDrafts={drafts.length > 0}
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
              open={shownId === exercise.id}
              onToggle={() => (shownId === exercise.id ? setOpenId(null) : openExercise(exercise.id))}
              next={(() => {
                const id = exerciseToOpen(exercises, sets, exercise.id);
                const found = exercises.find((e) => e.id === id);
                return found ? { name: found.name } : null;
              })()}
              onNext={() => {
                const id = exerciseToOpen(exercises, sets, exercise.id);
                if (id) openExercise(id);
              }}
            />
          ))}
        </div>

        <button id="anadir-ejercicio" type="button" aria-haspopup="dialog" onClick={() => setAdding(true)} className="btn">
          <Plus aria-hidden size={20} />
          Añadir ejercicio
        </button>
        {adding && (
          <Picker library={library} onPick={(e) => void addExercise(e)} onClose={() => setAdding(false)} />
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

      {error && !confirm && !paused && (
        <p role="alert" className="card border-danger p-3 text-sm text-danger">
          {error}
        </p>
      )}

      {historyMode ? (
        <button id="terminar-correccion" type="button" disabled={busy} onClick={() => void finishCorrection()} className="btn btn-primary">
          Terminar de corregir
        </button>
      ) : (
        <div className="flex flex-col gap-2">
          <button id="finalizar" type="button" disabled={busy} aria-haspopup="dialog" onClick={() => {
            setError("");
            if (!needsReview()) setConfirm("completed");
          }} className="btn btn-primary min-h-14 text-lg">
            Finalizar entrenamiento
          </button>
          <button id="cancelar" type="button" disabled={busy} aria-haspopup="dialog" onClick={() => {
            setError("");
            setConfirm("cancelled");
          }} className="btn btn-quiet">
            Cancelar entrenamiento
          </button>
        </div>
      )}

      {reviewDrafts && drafts.length > 0 ? (
        <WorkoutPanel
          title="Opciones sin guardar"
          triggerId={historyMode ? "terminar-correccion" : "finalizar"}
          onClose={() => setReviewDrafts(false)}
        >
          <p role="alert">
            Hay opciones de ejercicio sin guardar. Antes de terminar, pulsa «Guardar cambios»
            en cada ejercicio o elige «Descartar cambios» y confirma.
          </p>
          {drafts.map((exercise, index) => (
            <button
              type="button"
              key={exercise.id}
              data-initial={index === 0 ? "" : undefined}
              onClick={() => {
                setReviewDrafts(false);
                openExercise(exercise.id, true);
              }}
              className="btn"
            >
              Volver a {exercise.name} (ejercicio {exercises.indexOf(exercise) + 1})
            </button>
          ))}
        </WorkoutPanel>
      ) : confirm ? (
        <WorkoutPanel
          title={confirm === "completed" ? "¿Finalizar el entrenamiento?" : "¿Cancelar el entrenamiento?"}
          triggerId={confirm === "completed" ? "finalizar" : "cancelar"}
          onClose={() => setConfirm(null)}
          busy={busy}
        >
          {confirm === "completed" ? (
            <>
              <p className="flex items-baseline gap-2">
                <strong className="text-4xl tabular-nums">{summary.sets}</strong>
                {summary.sets === 1 ? "serie hecha" : "series hechas"}
              </p>
              {summary.pending > 0 && (
                <p className="text-muted">
                  Quedan {summary.pending} sin completar. No contarán en el historial ni en los récords.
                </p>
              )}
              {store.queue.length > 0 && !error && (
                <p className="text-sm text-danger">
                  Hay cambios pendientes. Para finalizar hace falta conexión y confirmar el guardado.
                </p>
              )}
            </>
          ) : (
            <>
              <p className="text-sm text-muted">
                No contará en el historial ni en los récords.
              </p>
              {drafts.length > 0 && (
                <p className="text-sm text-danger">Se perderán las opciones de ejercicio sin guardar.</p>
              )}
              {store.queue.length > 0 && (
                <p className="text-sm text-danger">
                  {store.queue.length === 1
                    ? "Hay 1 cambio sin enviar: se descartará y no se podrá recuperar."
                    : `Hay ${store.queue.length} cambios sin enviar: se descartarán y no se podrán recuperar.`}
                </p>
              )}
            </>
          )}
          {error && <p role="alert" className="text-danger">{error}</p>}
          <button
            type="button"
            disabled={busy}
            onClick={() => void changeStatus(confirm)}
            className={`btn min-h-14 ${confirm === "completed" ? "btn-primary" : "btn-danger"}`}
          >
            {busy ? "Confirmando…" : confirm === "completed" ? "Sí, finalizar" : "Sí, cancelarlo"}
          </button>
          {/* El foco entra en la pregunta, sobre la opción que no cambia nada. */}
          <button type="button" data-initial disabled={busy} onClick={() => setConfirm(null)} className="btn">
            Seguir entrenando
          </button>
        </WorkoutPanel>
      ) : null}

      {paused && (
        <div inert={blocked}>
          <PauseBar
            noNav={noNav}
            busy={busy}
            error={confirm ? "" : error}
            onResume={() => void changeStatus("active")}
          />
        </div>
      )}
      {!historyMode && !paused && resting?.restEndsAt && (
        <div inert={blocked}>
          <RestTimer
            noNav={noNav}
            endsAt={resting.restEndsAt}
            startedAt={resting.completedAt}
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
    </PanelNotice>
  );
}

/** El descanso real sigue montado y es el único que avisa con sonido o vibración. */
function RestNotice({ endsAt }: { endsAt: string }) {
  const [over, setOver] = useState(false);
  useEffect(() => {
    const left = Date.parse(endsAt) - Date.now();
    if (left < -60000) return;
    const end = window.setTimeout(() => setOver(true), Math.max(0, left));
    const hide = window.setTimeout(() => setOver(false), left + 60000);
    return () => {
      window.clearTimeout(end);
      window.clearTimeout(hide);
    };
  }, [endsAt]);
  return over ? <p role="status" className="px-4 text-sm font-semibold">Descanso terminado</p> : null;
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
    <p
      aria-label="Tiempo entrenado"
      className="flex h-12 items-center text-[1.75rem] leading-none font-bold tabular-nums min-[26rem]:text-[2.25rem]"
    >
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
    <WorkoutPanel title="Añadir ejercicio" triggerId="anadir-ejercicio" onClose={onClose}>
      <input
        type="search"
        data-initial
        aria-label="Buscar ejercicio"
        placeholder="Buscar ejercicio"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        className="input"
      />
      <ul className="divide-y divide-line">
        {found.map((exercise) => (
          <li key={exercise.id}>
            <button
              type="button"
              onClick={() => onPick(exercise)}
              className="flex min-h-14 w-full items-center justify-between gap-3 py-2 text-left"
            >
              <span className="font-semibold">{exercise.name}</span>
              <span className="max-w-[40%] shrink-0 text-right text-sm text-muted">{MUSCLES[exercise.primary_muscle]}</span>
            </button>
          </li>
        ))}
      </ul>
      {found.length === 0 && <p role="status" className="text-sm text-muted">No hay ejercicios con ese nombre.</p>}
    </WorkoutPanel>
  );
}
