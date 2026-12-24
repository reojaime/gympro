"use client";

import {
  ArrowDown,
  ArrowUp,
  ChartLine,
  Check,
  ChevronDown,
  History as HistoryIcon,
  Settings2,
  Trash2,
  Trophy,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState, type Dispatch, type SetStateAction } from "react";
import { NumberInput } from "./number-input";
import { MachineSetup } from "./machine-setup";
import {
  afterEdit,
  canBeDone,
  compareSets,
  copyPreviousLabel,
  describeSet,
  formatNumber,
  headlineRecords,
  previousSet,
  recordSets,
  shortSet,
  stillCorrecting,
  targetsChanged,
} from "./records";
import { currentSetId, exerciseProgress } from "./progress";
import { dropScroll } from "./keyboard-scroll";
import { prepareSound } from "./rest-timer";
import type { ExerciseRow, History, SetRow } from "./types";
import type { WorkoutStore } from "./use-workout";
import { WorkoutPanel } from "./workout-panel";

export const shortDate = new Intl.DateTimeFormat("es-ES", {
  day: "numeric",
  month: "short",
  year: "2-digit",
  timeZone: "Europe/Madrid",
});

const WEIGHT_LABEL = { external: "kg", bodyweight: "Lastre", assisted: "Ayuda" } as const;
// Por debajo de 360 px todas las zonas táctiles miden 44 px de ancho como mínimo
// (serie 44, anterior 48, reps 44, hecha 44; el peso se queda con el resto, ~52 px a 320 px).
const COLUMNS =
  "grid grid-cols-[2.75rem_3rem_minmax(0,1fr)_2.75rem_2.75rem] items-center gap-[3px] min-[360px]:grid-cols-[2.75rem_3.5rem_minmax(0,1fr)_3.5rem_3.5rem] min-[360px]:gap-1";

function targetText(exercise: ExerciseRow) {
  const { targetSets, repsMin, repsMax, targetWeight, targetRir, targetRpe } = exercise;
  const reps = repsMin && repsMax && repsMin !== repsMax ? `${repsMin}–${repsMax}` : (repsMin ?? repsMax);
  return [
    targetSets && reps ? `${targetSets} × ${reps}` : targetSets ? `${targetSets} series` : reps && `${reps} reps`,
    targetWeight !== null && `${formatNumber(targetWeight)} kg`,
    targetRir !== null && `RIR ${formatNumber(targetRir)}`,
    targetRpe !== null && `RPE ${formatNumber(targetRpe)}`,
    exercise.restSeconds ? `descanso ${exercise.restSeconds} s` : "sin descanso",
  ]
    .filter(Boolean)
    .join(" · ");
}

/** La marca anterior en dos líneas (peso y «×reps»): así cabe entera en la columna. */
function TwoLines({ text }: { text: string }) {
  const at = text.indexOf("×");
  if (at < 0) return text;
  return (
    <>
      <span className="block">{text.slice(0, at)}</span>
      <span className="block">{text.slice(at)}</span>
    </>
  );
}

/** Solo tras un toque aceptado. No desplazar al recuperar una sesión ni al ajustar el tiempo. */
function revealAfterSet(button: HTMLButtonElement) {
  // Este desplazamiento manda: la vuelta al origen tras cerrar el teclado no lo deshace.
  dropScroll();
  const row = button.closest("li");
  const workout = button.closest("[data-entreno]");
  if (!row || !workout) return;
  const start = window.scrollY;
  const focus = document.activeElement;
  // El primer descanso se monta tras el primer tick. Esperar solo al pintado inicial.
  let attempts = 0;
  const measure = () => {
    if (!button.isConnected || window.scrollY !== start || document.activeElement !== focus ||
        button.getAttribute("aria-pressed") !== "true" || !button.getClientRects().length) return;
    const timer = workout.querySelector("[data-descanso]");
    if (!timer) {
      if (++attempts < 5) requestAnimationFrame(measure);
      return;
    }

    const next = row.nextElementSibling;
    // Incluir el aviso provisional de esta serie y la fila siguiente si le toca.
    const target = next?.matches('[aria-current="true"]') ? next : row;
    const hidden = target.getBoundingClientRect().bottom - timer.getBoundingClientRect().top;
    if (hidden <= 0) return;
    const header = workout.querySelector("header.board");
    const top = Math.max(0, header?.getBoundingClientRect().bottom ?? 0);
    // Si hay campos extra desplegados, preservar también el botón que se acaba de pulsar.
    const room = button.getBoundingClientRect().top - top - 8;
    if (room > 0) window.scrollBy({ top: Math.min(room, hidden + 8), behavior: "instant" });
  };
  requestAnimationFrame(measure);
}

export function ExerciseCard({
  exercise,
  sets,
  exerciseSets,
  history,
  userId,
  setup,
  onSetup,
  machine,
  store,
  historyMode,
  position,
  total,
  onMove,
  open,
  onToggle,
  next,
  onNext,
  setDraftIds,
  hasDrafts,
}: {
  setDraftIds: Dispatch<SetStateAction<string[]>>;
  hasDrafts?: boolean;
  /** Plegado, la tarjeta sigue montada y solo se oculta: no se pierde nada de lo escrito. */
  open: boolean;
  onToggle: () => void;
  /** El ejercicio que viene después, si lo hay. */
  next: { name: string } | null;
  onNext: () => void;
  exercise: ExerciseRow;
  /** Series de esta tarjeta. */
  sets: SetRow[];
  /** Todas las series de este ejercicio en el entrenamiento (por si está repetido). */
  exerciseSets: SetRow[];
  history: History;
  userId: string;
  /** Ajustes de la máquina guardados para este ejercicio. null: no se saben. */
  setup: string | null;
  onSetup: (setup: string) => void;
  /** Máquina o polea: se ofrece apuntar cómo ponerla. */
  machine: boolean;
  store: WorkoutStore;
  historyMode: boolean;
  position: number;
  total: number;
  onMove: (step: -1 | 1) => void;
}) {
  const [panel, setPanel] = useState<"history" | "options" | null>(null);
  const [openSet, setOpenSet] = useState<string | null>(null);
  const [hint, setHint] = useState("");
  const [editingSetup, setEditingSetup] = useState(false);
  const optionsButton = useRef<HTMLButtonElement>(null);
  // Lo escrito en las opciones, hasta que se guarda, y cómo estaba al abrirlas.
  const [draft, setDraft] = useState(exercise);
  const [opened, setOpened] = useState(exercise);
  // Solo cuenta lo que se ha editado aquí, aunque la fila cambie en otro dispositivo.
  // Cerrar el panel o consultar el historial no resuelve el borrador.
  const dirty = targetsChanged(draft, opened);
  useEffect(() => {
    if (!dirty) return;
    const id = exercise.id;
    setDraftIds((ids) => [...ids, id]);
    return () => setDraftIds((ids) => ids.filter((other) => other !== id));
  }, [dirty, exercise.id, setDraftIds]);
  const { session } = store.workout;
  const { loadType } = exercise;
  const last = history.sessions[0];
  const records = headlineRecords(history.bests, loadType);
  const broken = recordSets(exerciseSets, history.bests, loadType);
  // Calentamientos primero.
  const rows = [...sets].sort(
    (a, b) => Number(b.warmup) - Number(a.warmup) || a.position - b.position,
  );

  const toggleDone = (set: SetRow, button: HTMLButtonElement) => {
    setHint("");
    if (set.completed) {
      store.saveSet({ ...set, completed: false, completedAt: null, restEndsAt: null });
      return;
    }
    if (!canBeDone(set, loadType)) {
      setHint(
        loadType === "bodyweight"
          ? "Escribe las repeticiones antes de marcar la serie."
          : "Escribe el peso y las repeticiones (o toca «Anterior» para copiarlos).",
      );
      return;
    }
    prepareSound();
    const now = Date.now();
    const rests = !historyMode && session.status === "active" && exercise.restSeconds > 0;
    const accepted = store.saveSet({
      ...set,
      completed: true,
      completedAt: historyMode ? session.endedAt : new Date(now).toISOString(),
      restEndsAt: rests ? new Date(now + exercise.restSeconds * 1000).toISOString() : null,
    });
    if (accepted && rests) revealAfterSet(button);
  };

  const addSet = (warmup: boolean) => {
    const same = sets.filter((s) => s.warmup === warmup);
    store.saveSet({
      id: crypto.randomUUID(),
      exerciseRowId: exercise.id,
      position: Math.max(-1, ...sets.map((s) => s.position)) + 1,
      weight: same.at(-1)?.weight ?? (warmup ? null : exercise.targetWeight),
      reps: null,
      rir: null,
      rpe: null,
      warmup,
      completed: false,
      completedAt: null,
      restEndsAt: null,
      version: 0,
    });
  };

  /** Cambiar valores; sin repeticiones o sin peso la serie deja de estar hecha. */
  const edit = (set: SetRow, values: Partial<SetRow>) => {
    const next = afterEdit({ ...set, ...values }, loadType);
    const accepted = store.saveSet(next);
    setHint(
      accepted && set.completed && !next.completed
        ? `Falta ${next.reps ? "el peso" : "las repeticiones"}: la serie ya no cuenta como hecha.`
        : "",
    );
  };

  const showOptions = () => {
    if (!dirty) {
      setDraft(exercise);
      setOpened(exercise);
    }
    setPanel("options");
  };
  let number = 0;
  const progress = exerciseProgress(sets);
  const current = currentSetId(rows);
  const bodyId = `cuerpo-${exercise.id}`;
  const targetId = `objetivo-${exercise.id}`;

  return (
    <section aria-label={exercise.name} className="card flex flex-col gap-1.5 p-2.5 sm:p-4">
      {/* Si la palabra más larga del nombre no cabe junto a los botones, estos bajan. */}
      <div className="flex flex-wrap items-start gap-1">
        <h2 className="max-w-full flex-1 text-[1.2rem] leading-tight font-bold">
          <button
            type="button"
            id={`ejercicio-${exercise.id}`}
            onClick={onToggle}
            aria-expanded={open}
            aria-controls={bodyId}
            aria-describedby={open ? targetId : undefined}
            className="flex min-h-12 w-full items-center gap-2 text-left"
          >
            <span className="min-w-0 flex-1 break-words">{exercise.name}</span>{" "}
            <span
              className={`flex shrink-0 items-center gap-1 text-base tabular-nums ${
                progress.complete ? "text-accent-ink" : "text-muted"
              }`}
            >
              {progress.complete && <Check size={18} strokeWidth={3} />}
              {progress.total <= 6 ? (
                <span aria-hidden className="flex gap-1">
                  {Array.from({ length: progress.total }, (_, i) => (
                    <span
                      key={i}
                      className={`size-2.5 rounded-full border-2 ${
                        i < progress.done ? "border-accent-ink bg-accent-ink" : "border-current"
                      }`}
                    />
                  ))}
                </span>
              ) : (
                <span aria-hidden>{progress.done}/{progress.total}</span>
              )}
              <span className="sr-only">{progress.done}/{progress.total}</span>
              <span className="sr-only">{progress.total === 1 ? " serie hecha" : " series hechas"}</span>
            </span>
            <ChevronDown
              aria-hidden
              size={20}
              className={`shrink-0 text-muted transition-transform duration-150 motion-reduce:transition-none ${
                open ? "rotate-180" : ""
              }`}
            />
          </button>
        </h2>
        <div hidden={!open} className="ml-auto flex shrink-0 gap-1">
        <button
          type="button"
          id={`historial-${exercise.id}`}
          onClick={() => setPanel("history")}
          aria-haspopup="dialog"
          aria-label={`Historial de ${exercise.name}`}
          className="btn w-12 shrink-0 px-0"
        >
          <HistoryIcon aria-hidden size={20} />
        </button>
        <button
          ref={optionsButton}
          type="button"
          id={`opciones-${exercise.id}`}
          onClick={showOptions}
          aria-haspopup="dialog"
          aria-label={`Opciones de ${exercise.name}`}
          className="btn w-12 shrink-0 px-0"
        >
          <Settings2 aria-hidden size={20} />
        </button>
        </div>
      </div>

      <div id={bodyId} hidden={!open} className="flex flex-col gap-2">
      {/* Fuera del botón: dentro, su nombre accesible lo taparía. */}
      <p id={targetId} className="text-sm leading-snug text-muted">
        {targetText(exercise)}
      </p>
      {dirty && (
        <button type="button" aria-haspopup="dialog" className="btn text-sm" onClick={showOptions}>
          Retomar opciones sin guardar
        </button>
      )}
      {setup !== null && (
        <MachineSetup
          userId={userId}
          exerciseId={exercise.exerciseId}
          name={exercise.name}
          setup={setup}
          offer={machine}
          editing={editingSetup}
          onEditing={setEditingSetup}
          onSaved={onSetup}
          fallbackFocus={optionsButton}
        />
      )}

      <div className="flex flex-col gap-0.5 text-sm">
        <p className="text-muted">
          {last
            ? `Última vez: ${shortDate.format(new Date(last.at))}`
            : "Sin datos anteriores de este ejercicio."}
        </p>
        {records.map(({ label, mark }) => (
          <p key={label} className="flex items-start gap-1.5">
            <Trophy aria-hidden size={15} className="mt-0.5 shrink-0 text-gold-ink" />
            <span>
              {label}: <strong>{describeSet(mark, loadType)}</strong>
              {"at" in mark && mark.at ? ` · ${shortDate.format(new Date(mark.at))}` : ""}
            </span>
          </p>
        ))}
        {exercise.notes && <p className="whitespace-pre-line text-muted">Nota: {exercise.notes}</p>}
      </div>

      {open && panel === "history" && (
        <WorkoutPanel
          title={`Historial de ${exercise.name}`}
          triggerId={`historial-${exercise.id}`}
          onClose={() => setPanel(null)}
        >
          <PastSessions history={history} loadType={loadType} />
          {hasDrafts ? (
            <p className="text-sm text-muted">
              Guarda o descarta las opciones pendientes antes de salir a ver evolución y récords.
            </p>
          ) : (
            <Link href={`/ejercicios/${exercise.exerciseId}/evolucion`} className="btn text-sm">
              <ChartLine aria-hidden size={18} />
              Ver evolución y récords
            </Link>
          )}
        </WorkoutPanel>
      )}
      {open && panel === "options" && (
        <Options
          dirty={dirty}
          onClose={() => setPanel(null)}
          onDiscard={() => {
            setDraft(opened);
            setPanel(null);
          }}
          draft={draft}
          setDraft={setDraft}
          onSave={(next) => {
            // Si cambió en otro sitio mientras se editaba, va sobre la versión que se
            // vio: el servidor avisará en vez de pisarlo.
            const version = targetsChanged(exercise, opened) ? opened.version : exercise.version;
            if (!store.saveExercise({ ...next, position: exercise.position, version })) return;
            setOpened(next);
            setPanel(null);
          }}
          onRemove={() => store.removeExercise(exercise)}
          onMove={(step) => {
            // Al mover la tarjeta, el navegador puede retirar su diálogo de la capa modal.
            setPanel(null);
            onMove(step);
            requestAnimationFrame(() => {
              optionsButton.current?.focus({ preventScroll: true });
              optionsButton.current?.scrollIntoView({ block: "center" });
            });
          }}
          // En el resto de ejercicios, el acceso a la configuración está aquí.
          onAddSetup={
            setup === "" && !machine && !editingSetup
              ? () => {
                  setPanel(null);
                  setEditingSetup(true);
                }
              : undefined
          }
          position={position}
          total={total}
          setCount={sets.length}
        />
      )}

      <div aria-hidden className={`${COLUMNS} pl-[3px] text-center min-[360px]:pl-1.5 text-xs font-semibold text-muted`}>
        <span>Serie</span>
        <span>Anterior</span>
        <span>{WEIGHT_LABEL[loadType]}</span>
        <span>Reps</span>
        <span>Hecha</span>
      </div>
      {/* Reponer las cifras apuntadas tras un rechazo sin desmontar Opciones. */}
      <ul key={store.refused} className="flex flex-col gap-0.5">
        {rows.map((set) => {
          const label = set.warmup ? "C" : String(++number);
          const name = set.warmup ? "calentamiento" : `serie ${label}`;
          const previous = previousSet(exerciseSets, set, last?.sets);
          const record = broken.get(set.id);
          const comparison =
            set.completed && set.reps && previous
              ? compareSets({ weight: set.weight, reps: set.reps }, previous, loadType)
              : null;
          return (
            // Hecha: relleno y marca. La que toca: marca lateral. Calentamiento: borde discontinuo.
            <li
              key={set.id}
              aria-current={set.id === current ? "true" : undefined}
              className={`rounded-xl border-l-[3px] py-0.5 pl-0 min-[360px]:border-l-4 min-[360px]:pl-0.5 ${
                set.id === current ? "border-accent-ink" : "border-transparent"
              } ${set.completed ? "bg-accent-tint" : ""}`}
            >
              <div className={COLUMNS}>
                <button
                  type="button"
                  onClick={() => setOpenSet(openSet === set.id ? null : set.id)}
                  aria-expanded={openSet === set.id}
                  aria-label={`Más datos de ${name}`}
                  className={`h-11 rounded-lg border text-base font-bold aria-expanded:border-accent-ink ${
                    set.warmup ? "border-dashed border-muted text-muted" : "border-line"
                  }`}
                >
                  {label}
                </button>
                <button
                  type="button"
                  // En una serie hecha no copia: un roce borraría lo apuntado.
                  disabled={!previous || set.completed}
                  onClick={() => previous && edit(set, { weight: previous.weight, reps: previous.reps })}
                  aria-label={
                    previous
                      ? copyPreviousLabel(previous, loadType, name)
                      : `Sin dato anterior para ${name}`
                  }
                  className="h-11 w-full max-w-28 min-w-0 justify-self-center rounded-lg px-0 text-xs leading-tight whitespace-nowrap text-muted tabular-nums enabled:border enabled:border-dashed enabled:border-line enabled:text-text enabled:active:scale-95 min-[360px]:text-sm"
                >
                  {previous ? <TwoLines text={shortSet(previous, loadType)} /> : "—"}
                </button>
                <NumberInput
                  label={`${WEIGHT_LABEL[loadType]} de ${name}`}
                  value={set.weight}
                  onValue={(weight) => edit(set, { weight })}
                  hold={(weight) => stillCorrecting(set, { weight }, loadType)}
                  placeholder="—"
                  big
                  // Intro en el peso pasa a las repeticiones de la misma serie.
                  onEnter={() => document.getElementById(`reps-${set.id}`)?.focus()}
                />
                <NumberInput
                  id={`reps-${set.id}`}
                  big
                  label={`Repeticiones de ${name}`}
                  value={set.reps}
                  onValue={(reps) => edit(set, { reps })}
                  hold={(reps) => stillCorrecting(set, { reps }, loadType)}
                  whole
                  placeholder="—"
                />
                <button
                  type="button"
                  data-un-toque="hecha"
                  onClick={(event) => toggleDone(set, event.currentTarget)}
                  aria-pressed={set.completed}
                  aria-label={`Completar ${name}`}
                  className="flex h-11 items-center justify-center rounded-xl border-2 border-field-line text-muted transition-transform duration-150 active:scale-95 motion-reduce:transition-none aria-pressed:border-accent-ink aria-pressed:bg-accent aria-pressed:text-accent-text"
                >
                  <Check aria-hidden size={24} strokeWidth={3} />
                </button>
              </div>

              {(comparison || record || set.rir !== null || set.rpe !== null) && (
                <p className="flex flex-wrap gap-x-3 px-1 pt-0.5 text-xs">
                  {record && (
                    <span role="status" className="flex items-center gap-1 font-bold text-gold-ink">
                      <Trophy aria-hidden size={13} />
                      {record === "weight"
                        ? loadType === "assisted"
                          ? "Récord: menos ayuda"
                          : "Récord de peso"
                        : "Récord de repeticiones"}
                      {session.status !== "completed" && " (provisional)"}
                    </span>
                  )}
                  {comparison && (
                    <span
                      className={
                        comparison.trend === "up"
                          ? "text-accent-ink"
                          : comparison.trend === "down"
                            ? "text-danger"
                            : "text-muted"
                      }
                    >
                      vs. anterior: {comparison.text}
                    </span>
                  )}
                  {set.rir !== null && <span className="text-muted">RIR {formatNumber(set.rir)}</span>}
                  {set.rpe !== null && <span className="text-muted">RPE {formatNumber(set.rpe)}</span>}
                </p>
              )}

              {openSet === set.id && (
                <div className="grid grid-cols-2 gap-2 p-1 pt-2 sm:grid-cols-4">
                  <label className="flex flex-col gap-1 text-xs font-semibold">
                    RIR (opcional)
                    <NumberInput
                      label={`RIR de ${name}`}
                      value={set.rir}
                      onValue={(rir) => store.saveSet({ ...set, rir })}
                      max={10}
                    />
                  </label>
                  <label className="flex flex-col gap-1 text-xs font-semibold">
                    RPE (opcional)
                    <NumberInput
                      label={`RPE de ${name}`}
                      value={set.rpe}
                      onValue={(rpe) => store.saveSet({ ...set, rpe })}
                      min={1}
                      max={10}
                    />
                  </label>
                  <label className="flex min-h-12 items-center gap-2 self-end text-sm font-semibold">
                    <input
                      type="checkbox"
                      checked={set.warmup}
                      onChange={(e) => store.saveSet({ ...set, warmup: e.target.checked })}
                      className="size-6 accent-(--color-accent)"
                    />
                    Calentamiento
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      if (!set.completed || window.confirm("¿Borrar esta serie ya hecha?")) {
                        store.removeSet(set);
                      }
                    }}
                    className="btn btn-danger self-end"
                  >
                    <Trash2 aria-hidden size={18} />
                    Borrar serie
                  </button>
                </div>
              )}
            </li>
          );
        })}
      </ul>

      {hint && (
        <p role="alert" className="text-sm text-danger">
          {hint}
        </p>
      )}

      <div className="grid grid-cols-2 gap-2">
        <button type="button" onClick={() => addSet(false)} className="btn">
          + Serie
        </button>
        <button
          type="button"
          onClick={() => addSet(true)}
          className="btn btn-quiet px-1 text-sm whitespace-nowrap min-[360px]:text-base"
        >
          + Calentamiento
        </button>
      </div>

      {next && progress.complete && (
        <button
          type="button"
          onClick={onNext}
          aria-label={`Siguiente ejercicio: ${next.name}`}
          className="btn btn-primary"
        >
          Siguiente ejercicio
          <ChevronDown aria-hidden size={20} />
        </button>
      )}
      </div>
    </section>
  );
}

function PastSessions({ history, loadType }: { history: History; loadType: ExerciseRow["loadType"] }) {
  if (!history.sessions.length) {
    return <p className="rounded-xl bg-raised p-3 text-sm text-muted">Todavía no hay sesiones completadas con este ejercicio.</p>;
  }
  const marks = [...history.bests].sort((a, b) => b.weight - a.weight);
  return (
    <div className="flex flex-col gap-3">
      <div>
        <h3 className="mb-1 text-sm font-semibold text-muted">Máximo de repeticiones con cada peso</h3>
        <ul className="grid grid-cols-1 gap-x-4 min-[380px]:grid-cols-2">
          {marks.map((mark) => (
            <li key={mark.weight} className="text-lg font-semibold tabular-nums">
              {describeSet(mark, loadType)}{" "}
              <span className="text-sm font-normal text-muted">· {shortDate.format(new Date(mark.at))}</span>
            </li>
          ))}
        </ul>
      </div>
      <ul className="flex flex-col gap-3">
        {history.sessions.map((past) => (
          <li key={past.sessionId} className="border-t border-line pt-2">
            <p className="font-bold">
              {shortDate.format(new Date(past.at))}{" "}
              <span className="font-normal text-muted">· {past.name}</span>
            </p>
            <ul>
              {past.sets.map((set, index) => (
                <li key={index} className="text-lg tabular-nums">
                  {describeSet(set, loadType)}
                  {set.warmup && <span className="text-muted"> · calentamiento</span>}
                  {set.rir !== null && <span className="text-muted"> · RIR {formatNumber(set.rir)}</span>}
                  {set.rpe !== null && <span className="text-muted"> · RPE {formatNumber(set.rpe)}</span>}
                </li>
              ))}
            </ul>
            {past.notes && <p className="whitespace-pre-line text-muted">Nota: {past.notes}</p>}
            {past.sessionNotes && (
              <p className="whitespace-pre-line text-muted">Ese día: {past.sessionNotes}</p>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

function Options({
  dirty,
  onClose,
  onDiscard,
  draft,
  setDraft,
  onSave,
  onRemove,
  onMove,
  onAddSetup,
  position,
  total,
  setCount,
}: {
  dirty: boolean;
  onClose: () => void;
  onDiscard: () => void;
  draft: ExerciseRow;
  setDraft: Dispatch<SetStateAction<ExerciseRow>>;
  onSave: (next: ExerciseRow) => void;
  onRemove: () => void;
  onMove: (step: -1 | 1) => void;
  onAddSetup?: () => void;
  position: number;
  total: number;
  setCount: number;
}) {
  const [confirming, setConfirming] = useState<"remove" | "discard" | null>(null);
  const back = () => {
    setConfirming(null);
    requestAnimationFrame(() => document.getElementById(`${confirming}-${draft.id}`)?.focus());
  };
  const field = (
    label: string,
    key: "targetSets" | "repsMin" | "repsMax" | "targetWeight" | "restSeconds" | "targetRir" | "targetRpe",
    options: { whole?: boolean; min?: number; max: number },
  ) => (
    <label className="flex flex-col gap-1 text-xs font-semibold">
      {label}
      <NumberInput
        label={label}
        value={draft[key]}
        onValue={(value) =>
          setDraft((d) => ({ ...d, [key]: key === "restSeconds" ? (value ?? 0) : value }))
        }
        {...options}
      />
    </label>
  );
  const invalid =
    draft.repsMin !== null && draft.repsMax !== null && draft.repsMax < draft.repsMin;

  return (
    <WorkoutPanel
      title={confirming === "remove" ? "¿Quitar el ejercicio?" : confirming ? "¿Descartar los cambios?" : `Opciones de ${draft.name}`}
      triggerId={`opciones-${draft.id}`}
      onClose={onClose}
      onBack={confirming ? back : undefined}
    >
      {confirming ? (
        <>
          <p>{draft.name}</p>
          {confirming === "remove" && setCount > 0 && (
            <p className="text-danger">
              {setCount === 1 ? "Se borrará también su serie." : `Se borrarán también sus ${setCount} series.`}
            </p>
          )}
          {dirty && <p>Se perderán las opciones sin guardar de este ejercicio.</p>}
          <button type="button" autoFocus onClick={back} className="btn">Volver a opciones</button>
          <button type="button" onClick={confirming === "remove" ? onRemove : onDiscard} className="btn btn-danger">
            {confirming === "remove" ? "Sí, quitarlo" : "Sí, descartar cambios"}
          </button>
        </>
      ) : (
        <>
          <p className="text-sm text-muted">Estos cambios solo afectan a este entrenamiento, no a tu rutina.</p>
          <div className="grid grid-cols-2 gap-2">
            <button type="button" disabled={position === 0} onClick={() => onMove(-1)} className="btn">
              <ArrowUp aria-hidden size={18} />
              Subir
            </button>
            <button type="button" disabled={position === total - 1} onClick={() => onMove(1)} className="btn">
              <ArrowDown aria-hidden size={18} />
              Bajar
            </button>
          </div>
          {onAddSetup && (
            <button type="button" onClick={onAddSetup} className="btn">
              Añadir ajuste de la máquina
            </button>
          )}
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {field("Series objetivo", "targetSets", { whole: true, min: 1, max: 20 })}
            {field("Descanso (s)", "restSeconds", { whole: true, max: 3600 })}
            {field("Reps mínimas", "repsMin", { whole: true, min: 1, max: 1000 })}
            {field("Reps máximas", "repsMax", { whole: true, min: 1, max: 1000 })}
            {field("Peso objetivo (kg)", "targetWeight", { max: 1000 })}
            {field("RIR objetivo", "targetRir", { max: 10 })}
            {field("RPE objetivo", "targetRpe", { min: 1, max: 10 })}
          </div>
          <label className="flex flex-col gap-1 text-xs font-semibold">
            Notas de este ejercicio
            <textarea
              value={draft.notes}
              maxLength={2000}
              rows={2}
              onChange={(e) => setDraft((d) => ({ ...d, notes: e.target.value }))}
              className="input font-normal"
            />
          </label>
          {invalid && (
            <p role="alert" className="text-sm text-danger">
              Las repeticiones máximas no pueden ser menos que las mínimas.
            </p>
          )}
          <button
            type="button"
            disabled={invalid}
            onClick={() => onSave(draft)}
            className="btn btn-primary"
          >
            Guardar cambios
          </button>
          {dirty && (
            <>
              <p className="text-sm text-muted">Puedes cerrar y retomar el borrador aquí. Guárdalo antes de salir o recargar.</p>
              <button id={`discard-${draft.id}`} type="button" className="btn btn-quiet" onClick={() => setConfirming("discard")}>
                Descartar cambios
              </button>
            </>
          )}
          <button
            id={`remove-${draft.id}`}
            type="button"
            onClick={() => setConfirming("remove")}
            className="btn btn-danger"
          >
            <Trash2 aria-hidden size={18} />
            Quitar del entrenamiento
          </button>
        </>
      )}
    </WorkoutPanel>
  );
}
