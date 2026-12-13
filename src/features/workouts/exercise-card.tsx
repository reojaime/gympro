"use client";

import {
  ArrowDown,
  ArrowUp,
  ChartLine,
  Check,
  History as HistoryIcon,
  Settings2,
  Trash2,
  Trophy,
} from "lucide-react";
import Link from "next/link";
import { useRef, useState, type Dispatch, type SetStateAction } from "react";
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
import { prepareSound } from "./rest-timer";
import type { ExerciseRow, History, SetRow } from "./types";
import type { WorkoutStore } from "./use-workout";

export const shortDate = new Intl.DateTimeFormat("es-ES", {
  day: "numeric",
  month: "short",
  year: "2-digit",
  timeZone: "Europe/Madrid",
});

const WEIGHT_LABEL = { external: "kg", bodyweight: "Lastre", assisted: "Ayuda" } as const;
const COLUMNS = "grid grid-cols-[2.25rem_minmax(0,1fr)_4.25rem_3.25rem_3rem] items-center gap-1";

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
}: {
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
  const { session } = store.workout;
  const { loadType } = exercise;
  const last = history.sessions[0];
  const records = headlineRecords(history.bests, loadType);
  const broken = recordSets(exerciseSets, history.bests, loadType);
  // Calentamientos primero.
  const rows = [...sets].sort(
    (a, b) => Number(b.warmup) - Number(a.warmup) || a.position - b.position,
  );

  const toggleDone = (set: SetRow) => {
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
    store.saveSet({
      ...set,
      completed: true,
      completedAt: historyMode ? session.endedAt : new Date(now).toISOString(),
      restEndsAt: rests ? new Date(now + exercise.restSeconds * 1000).toISOString() : null,
    });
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
    setHint(
      set.completed && !next.completed
        ? `Falta ${next.reps ? "el peso" : "las repeticiones"}: la serie ya no cuenta como hecha.`
        : "",
    );
    store.saveSet(next);
  };

  const toggle = (name: "history" | "options") => {
    if (
      panel === "options" &&
      targetsChanged(draft, exercise) &&
      !window.confirm("¿Cerrar sin guardar? Se perderán los cambios de este ejercicio.")
    ) {
      return;
    }
    const next = panel === name ? null : name;
    if (next === "options") {
      setDraft(exercise);
      setOpened(exercise);
    }
    setPanel(next);
  };
  let number = 0;

  return (
    <section aria-label={exercise.name} className="card flex flex-col gap-2 p-3 sm:p-4">
      <div className="flex items-start gap-1">
        <div className="min-w-0 flex-1">
          <h2 className="text-lg leading-tight font-bold break-words">{exercise.name}</h2>
          <p className="text-sm text-muted">{targetText(exercise)}</p>
        </div>
        <button
          type="button"
          onClick={() => toggle("history")}
          aria-expanded={panel === "history"}
          aria-label={`Historial de ${exercise.name}`}
          className="btn w-12 shrink-0 px-0 aria-expanded:border-accent aria-expanded:text-accent"
        >
          <HistoryIcon aria-hidden size={20} />
        </button>
        <button
          ref={optionsButton}
          type="button"
          onClick={() => toggle("options")}
          aria-expanded={panel === "options"}
          aria-label={`Opciones de ${exercise.name}`}
          className="btn w-12 shrink-0 px-0 aria-expanded:border-accent aria-expanded:text-accent"
        >
          <Settings2 aria-hidden size={20} />
        </button>
      </div>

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
            <Trophy aria-hidden size={15} className="mt-0.5 shrink-0 text-accent" />
            <span>
              {label}: <strong>{describeSet(mark, loadType)}</strong>
              {"at" in mark && mark.at ? ` · ${shortDate.format(new Date(mark.at))}` : ""}
            </span>
          </p>
        ))}
        {exercise.notes && <p className="whitespace-pre-line text-muted">Nota: {exercise.notes}</p>}
      </div>

      {panel === "history" && (
        <>
          <PastSessions history={history} loadType={loadType} />
          <Link href={`/ejercicios/${exercise.exerciseId}/evolucion`} className="btn text-sm">
            <ChartLine aria-hidden size={18} />
            Ver evolución y récords
          </Link>
        </>
      )}
      {panel === "options" && (
        <Options
          draft={draft}
          setDraft={setDraft}
          onSave={(next) => {
            // Si cambió en otro sitio mientras se editaba, va sobre la versión que se
            // vio: el servidor avisará en vez de pisarlo.
            const version = targetsChanged(exercise, opened) ? opened.version : exercise.version;
            store.saveExercise({ ...next, position: exercise.position, version });
            setPanel(null);
          }}
          onRemove={() => store.removeExercise(exercise)}
          onMove={onMove}
          // En el resto de ejercicios, el acceso a la configuración está aquí.
          onAddSetup={
            setup === "" && !machine
              ? () => {
                  // Se cierran las opciones para ver solo el formulario, salvo que
                  // haya cambios sin guardar en ellas.
                  if (!targetsChanged(draft, exercise)) setPanel(null);
                  setEditingSetup(true);
                }
              : undefined
          }
          position={position}
          total={total}
          setCount={sets.length}
        />
      )}

      <div aria-hidden className={`${COLUMNS} text-center text-xs font-semibold text-muted`}>
        <span>Serie</span>
        <span>Anterior</span>
        <span>{WEIGHT_LABEL[loadType]}</span>
        <span>Reps</span>
        <span>Hecha</span>
      </div>
      <ul className="flex flex-col gap-1">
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
            <li key={set.id} className={`rounded-xl py-0.5 ${set.completed ? "bg-accent/10" : ""}`}>
              <div className={COLUMNS}>
                <button
                  type="button"
                  onClick={() => setOpenSet(openSet === set.id ? null : set.id)}
                  aria-expanded={openSet === set.id}
                  aria-label={`Más datos de ${name}`}
                  className={`h-12 rounded-lg border border-line font-bold aria-expanded:border-accent ${
                    set.warmup ? "text-muted" : ""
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
                  className="h-12 min-w-0 rounded-lg text-sm whitespace-nowrap text-muted tabular-nums enabled:underline enabled:decoration-dotted enabled:underline-offset-4"
                >
                  {previous ? shortSet(previous, loadType) : "—"}
                </button>
                <NumberInput
                  label={`${WEIGHT_LABEL[loadType]} de ${name}`}
                  value={set.weight}
                  onValue={(weight) => edit(set, { weight })}
                  hold={(weight) => stillCorrecting(set, { weight }, loadType)}
                  placeholder="—"
                />
                <NumberInput
                  label={`Repeticiones de ${name}`}
                  value={set.reps}
                  onValue={(reps) => edit(set, { reps })}
                  hold={(reps) => stillCorrecting(set, { reps }, loadType)}
                  whole
                  placeholder="—"
                />
                <button
                  type="button"
                  onClick={() => toggleDone(set)}
                  aria-pressed={set.completed}
                  aria-label={`Completar ${name}`}
                  className="flex h-12 items-center justify-center rounded-lg border border-field-line text-muted aria-pressed:border-accent aria-pressed:bg-accent aria-pressed:text-accent-text"
                >
                  <Check aria-hidden size={24} strokeWidth={3} />
                </button>
              </div>

              {(comparison || record || set.rir !== null || set.rpe !== null) && (
                <p className="flex flex-wrap gap-x-3 px-1 pt-0.5 text-xs">
                  {record && (
                    <span role="status" className="flex items-center gap-1 font-bold text-accent">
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
                          ? "text-accent"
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
                    className="btn self-end text-danger"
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
          className="btn px-1 text-sm whitespace-nowrap text-muted min-[360px]:text-base"
        >
          + Calentamiento
        </button>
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
    <div className="flex max-h-80 flex-col gap-3 overflow-y-auto rounded-xl bg-raised p-3 text-sm">
      <div>
        <h3 className="font-bold">Máximo de repeticiones con cada peso</h3>
        <ul className="grid grid-cols-1 gap-x-4 min-[380px]:grid-cols-2">
          {marks.map((mark) => (
            <li key={mark.weight} className="tabular-nums">
              {describeSet(mark, loadType)}{" "}
              <span className="text-muted">· {shortDate.format(new Date(mark.at))}</span>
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
                <li key={index} className="tabular-nums">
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
  const [confirming, setConfirming] = useState(false);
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
    <div className="flex flex-col gap-3 rounded-xl bg-raised p-3">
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
      <p className="text-xs text-muted">Estos cambios solo afectan a este entrenamiento, no a tu rutina.</p>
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
      <button
        type="button"
        onClick={() => (confirming ? onRemove() : setConfirming(true))}
        className="btn text-danger"
      >
        <Trash2 aria-hidden size={18} />
        {confirming ? "Pulsa otra vez para quitarlo" : "Quitar del entrenamiento"}
      </button>
      {confirming && setCount > 0 && (
        <p role="alert" className="text-sm text-danger">
          {setCount === 1
            ? "Se borrará también su serie."
            : `Se borrarán también sus ${setCount} series.`}
        </p>
      )}
    </div>
  );
}
