"use client";

import { Check, Copy } from "lucide-react";
import Link from "next/link";
import { unstable_rethrow } from "next/navigation";
import { useEffect, useState, useSyncExternalStore, useTransition } from "react";
import { Feedback } from "@/components/form";
import type { Exercise } from "@/features/exercises/catalog";
import { importRoutine } from "./actions";
import { ExerciseChoice } from "./exercise-choice";
import { MAX_BYTES, parseImport, type ImportDraft, type ImportExercise, type Targets } from "./parse";
import { checkImport, choiceKey, DEFAULT_REST, initialChoices, type Choice, type Choices } from "./plan";

type Props = { userId: string; exercises: Exercise[]; routineNames: string[]; prompt: string };

/** El borrador sobrevive a una recarga, con su identificador: así no se guarda dos veces. */
type Work = { userId: string; routineId: string; draft: ImportDraft; choices: Choices };
const STORAGE = "gympro:importar";

function restore(userId: string): Work | null {
  try {
    const work = JSON.parse(sessionStorage.getItem(STORAGE) ?? "null") as Work | null;
    return work?.userId === userId && Array.isArray(work.draft?.days) ? work : null;
  } catch {
    return null;
  }
}

const never = () => () => {};

export function ImportWizard(props: Props) {
  // El borrador está en el navegador: se pinta cuando ya se puede leer.
  const inBrowser = useSyncExternalStore(never, () => true, () => false);
  return inBrowser ? <Wizard {...props} /> : <p className="text-muted">Cargando…</p>;
}

function Wizard({ userId, exercises, routineNames, prompt }: Props) {
  const [work, setWork] = useState<Work | null>(() => restore(userId));
  const [saved, setSaved] = useState<{ id: string; name: string; created: boolean } | null>(null);

  useEffect(() => {
    try {
      if (work) sessionStorage.setItem(STORAGE, JSON.stringify(work));
      else sessionStorage.removeItem(STORAGE);
    } catch {
      // Sin almacenamiento, el borrador solo vive mientras no se recargue.
    }
  }, [work]);

  if (saved) {
    return (
      <div className="card flex flex-col gap-3 p-4" role="status">
        <p className="flex items-center gap-2 text-lg font-bold">
          <Check aria-hidden className="text-accent" />
          {saved.created ? "Rutina guardada" : "Esta rutina ya estaba guardada"}
        </p>
        <p className="text-muted break-words">
          «{saved.name}» está en tus rutinas. Tu historial y tus récords siguen igual.
        </p>
        <Link href={`/rutinas/${saved.id}`} className="btn btn-primary">
          Ver la rutina
        </Link>
        <Link href="/entrenar" className="btn">
          Ir a entrenar
        </Link>
        <button type="button" className="btn" onClick={() => setSaved(null)}>
          Importar otra
        </button>
      </div>
    );
  }

  if (!work) {
    return (
      <Source
        prompt={prompt}
        onDraft={(draft) =>
          setWork({
            userId,
            routineId: crypto.randomUUID(),
            draft,
            choices: initialChoices(draft, exercises),
          })
        }
      />
    );
  }

  return (
    <Preview
      work={work}
      exercises={exercises}
      routineNames={routineNames}
      onChange={setWork}
      onSaved={(created) => {
        setSaved({ id: work.routineId, name: work.draft.name.trim(), created });
        setWork(null);
      }}
    />
  );
}

// ------------------------------------------------------------------ Paso 1

async function readFile(file: File) {
  const bytes = await file.arrayBuffer();
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    // Excel en español guarda los CSV con otra codificación.
    return new TextDecoder("windows-1252").decode(bytes);
  }
}

function Source({ prompt, onDraft }: { prompt: string; onDraft: (draft: ImportDraft) => void }) {
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [copied, setCopied] = useState("");

  function analyze(content: string) {
    const result = parseImport(content);
    if (result.ok) onDraft(result.draft);
    else setError(result.error);
  }

  return (
    <div className="flex flex-col gap-5">
      <section className="card flex flex-col gap-3 p-4">
        <h2 className="text-lg font-bold">1. Pide la rutina a Gemini</h2>
        <ol className="list-decimal pl-5 text-sm text-muted">
          <li>Copia el prompt y pégalo en Gemini (o ChatGPT, o Claude).</li>
          <li>Cambia lo que está entre [corchetes] y envíalo.</li>
          <li>Copia su respuesta entera y vuelve aquí.</li>
        </ol>
        <button
          type="button"
          className="btn btn-primary"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(prompt);
              setCopied("Prompt copiado. Pégalo en Gemini.");
            } catch {
              setCopied("No se ha podido copiar solo. Ábrelo abajo y cópialo a mano.");
            }
          }}
        >
          <Copy aria-hidden size={18} />
          Copiar prompt para Gemini
        </button>
        <p className="text-sm text-accent" aria-live="polite">
          {copied}
        </p>
        <details>
          <summary className="cursor-pointer py-2 text-sm font-semibold">Ver el prompt</summary>
          <textarea
            readOnly
            value={prompt}
            rows={12}
            aria-label="Prompt para Gemini"
            className="input mt-2 font-mono text-xs!"
          />
        </details>
        <p className="text-sm text-muted">
          GYMPRO no envía nada a ninguna IA. Si quieres que tenga en cuenta tus marcas,{" "}
          <Link href="/historial/exportar" className="underline">
            exporta tu historial
          </Link>{" "}
          y adjúntalo tú.
        </p>
      </section>

      <form
        className="card flex flex-col gap-3 p-4"
        onSubmit={(event) => {
          event.preventDefault();
          analyze(text);
        }}
      >
        <h2 className="text-lg font-bold">2. Pega la respuesta</h2>
        <label className="flex flex-col gap-2 text-sm font-medium">
          Respuesta de la IA (JSON)
          <textarea
            value={text}
            onChange={(event) => {
              setText(event.target.value);
              setError("");
            }}
            rows={8}
            spellCheck={false}
            placeholder='{ "format": "gympro.routine", … }'
            className="input font-mono text-sm!"
          />
        </label>
        <button type="submit" className="btn btn-primary" disabled={!text.trim()}>
          Revisar rutina
        </button>
        <label className="flex flex-col gap-2 text-sm font-medium">
          O elige un archivo JSON o CSV
          <input
            type="file"
            accept=".json,.csv,.txt,application/json,text/csv,text/plain"
            className="input"
            onChange={async (event) => {
              const input = event.target;
              const file = input.files?.[0];
              if (!file) return;
              // El tamaño se comprueba antes de leer el archivo.
              if (file.size > MAX_BYTES) setError("El archivo es demasiado grande (máximo 200 KB).");
              else analyze(await readFile(file));
              input.value = "";
            }}
          />
        </label>
        <Feedback error={error} />
      </form>
    </div>
  );
}

// ------------------------------------------------------------------ Paso 2

const WEIGHT_LABEL = { external: "Peso", bodyweight: "Lastre", assisted: "Ayuda" };

function summary(item: ImportExercise, weight: string) {
  const t = item.targets;
  const reps =
    t.target_reps_min === t.target_reps_max
      ? t.target_reps_min || "?"
      : `${t.target_reps_min || "?"}–${t.target_reps_max || "?"}`;
  return [
    `${t.target_sets || "?"} series × ${reps} reps`,
    t.target_weight_kg
      ? `${weight.toLowerCase()} ${t.target_weight_kg.replace(".", ",")} kg`
      : "sin peso objetivo",
    t.rest_seconds ? `descanso ${t.rest_seconds} s` : `descanso ${DEFAULT_REST} s (por defecto)`,
    t.target_rir && `RIR ${t.target_rir}`,
    t.target_rpe && `RPE ${t.target_rpe}`,
  ]
    .filter(Boolean)
    .join(" · ");
}

function Preview({
  work,
  exercises,
  routineNames,
  onChange,
  onSaved,
}: {
  work: Work;
  exercises: Exercise[];
  routineNames: string[];
  onChange: (work: Work | null) => void;
  onSaved: (created: boolean) => void;
}) {
  const { draft, choices } = work;
  const { errors, payload } = checkImport(draft, choices, exercises, work.routineId);
  const [saveError, setSaveError] = useState("");
  const [saving, startSaving] = useTransition();
  const [acceptedName, setAcceptedName] = useState("");
  const name = draft.name.trim();
  const repeated = routineNames.some((other) => other.toLowerCase() === name.toLowerCase());
  const needsConfirmation = repeated && acceptedName !== name;

  const byId = new Map(exercises.map((exercise) => [exercise.id, exercise]));
  const items = draft.days.flatMap((day) => day.exercises);
  // Cada ejercicio distinto, una vez.
  const unique = [...new Map(items.map((item) => [choiceKey(item), item])).entries()];
  const choiceOf = (key: string): Choice => choices[key] ?? { type: "pending" };
  const open = unique.filter(([key]) => ["pending", "new"].includes(choiceOf(key).type));
  const settled = unique.filter(([key]) => ["existing", "skip"].includes(choiceOf(key).type));
  const recognized = unique.filter(([key]) => choiceOf(key).type === "existing").length;
  const pending = unique.filter(([key]) => choiceOf(key).type === "pending").length;

  const setDraft = (change: Partial<ImportDraft>) => {
    setSaveError("");
    onChange({ ...work, draft: { ...draft, ...change } });
  };
  const choose = (key: string, choice: Choice) => {
    setSaveError("");
    onChange({ ...work, choices: { ...choices, [key]: choice } });
  };
  const setDay = (d: number, change: Partial<ImportDraft["days"][number]>) =>
    setDraft({ days: draft.days.map((day, i) => (i === d ? { ...day, ...change } : day)) });
  const setTarget = (d: number, e: number, field: keyof Targets, value: string) =>
    setDay(d, {
      exercises: draft.days[d].exercises.map((item, i) =>
        i === e ? { ...item, targets: { ...item.targets, [field]: value } } : item,
      ),
    });
  const problems = (at: string) => errors.filter((error) => error.at === at);
  const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

  function save() {
    if (!payload) return;
    setSaveError("");
    startSaving(async () => {
      try {
        const result = await importRoutine(payload);
        if (result.ok) onSaved(result.created);
        else setSaveError(result.error);
      } catch (error) {
        unstable_rethrow(error);
        setSaveError(
          "No hemos podido confirmar el guardado. Comprueba la conexión y pulsa «Guardar rutina» otra vez: no se duplicará.",
        );
      }
    });
  }

  return (
    <div className="flex flex-col gap-5">
      <section className="card flex flex-col gap-3 p-4">
        <h2 className="text-lg font-bold">Revisa antes de guardar</h2>
        <p className="text-sm text-muted">
          {count(draft.days.length, "día", "días")} ·{" "}
          {count(items.length, "ejercicio", "ejercicios")} ·{" "}
          {count(recognized, "reconocido", "reconocidos")} ·{" "}
          <span className={pending ? "font-semibold text-danger" : ""}>
            {pending} por confirmar
          </span>
          . Todavía no se ha guardado nada.
        </p>
        <label className="flex flex-col gap-2 text-sm font-medium">
          Nombre de la rutina
          <input
            value={draft.name}
            onChange={(event) => setDraft({ name: event.target.value })}
            className="input"
          />
        </label>
        <label className="flex flex-col gap-2 text-sm font-medium">
          Notas (opcional)
          <textarea
            value={draft.notes}
            onChange={(event) => setDraft({ notes: event.target.value })}
            rows={draft.notes ? 4 : 2}
            className="input"
          />
        </label>
        {[...problems("name"), ...problems("notes")].map((problem) => (
          <p key={problem.message} className="text-sm text-danger">
            {problem.message}
          </p>
        ))}
        {draft.warnings.length > 0 && (
          <ul className="list-disc pl-5 text-sm">
            {draft.warnings.map((warning) => (
              <li key={warning}>Aviso: {warning}</li>
            ))}
          </ul>
        )}
      </section>

      {open.length > 0 && (
        <section className="flex flex-col gap-3">
          <h2 className="text-lg font-bold">Ejercicios que no estaban en tu biblioteca ({open.length})</h2>
          {open.map(([key, item]) => (
            <ExerciseChoice
              key={key}
              item={item}
              choice={choiceOf(key)}
              exercises={exercises}
              onChoose={(choice) => choose(key, choice)}
            />
          ))}
        </section>
      )}

      {settled.length > 0 && (
        <details className="card p-4">
          <summary className="cursor-pointer font-semibold">
            Ejercicios decididos ({settled.length})
          </summary>
          <ul className="mt-3 flex flex-col gap-2">
            {settled.map(([key, item]) => {
              const choice = choiceOf(key);
              const found = choice.type === "existing" ? byId.get(choice.id) : undefined;
              return (
                <li key={key} className="flex items-center justify-between gap-3">
                  <span className="min-w-0 text-sm break-words">
                    «{item.name}» →{" "}
                    <strong>{choice.type === "skip" ? "no se importa" : found?.name}</strong>
                  </span>
                  <button
                    type="button"
                    className="btn shrink-0"
                    aria-label={`Cambiar «${item.name}»`}
                    onClick={() => choose(key, { type: "pending" })}
                  >
                    Cambiar
                  </button>
                </li>
              );
            })}
          </ul>
        </details>
      )}

      {draft.days.map((day, d) => (
        <section key={d} className="flex flex-col gap-3">
          <label className="flex flex-col gap-2 text-sm font-medium">
            Día {d + 1}
            <input
              value={day.name}
              onChange={(event) => setDay(d, { name: event.target.value })}
              className="input text-lg! font-bold"
            />
          </label>
          {problems(`day.${d}`).map((problem) => (
            <p key={problem.message} className="text-sm text-danger">
              {problem.message}
            </p>
          ))}
          <ol className="flex flex-col gap-3">
            {day.exercises.map((item, e) => {
              const choice = choiceOf(choiceKey(item));
              const found = choice.type === "existing" ? byId.get(choice.id) : undefined;
              const loadType =
                found?.load_type ?? (choice.type === "new" ? choice.load_type : "external");
              const weight = WEIGHT_LABEL[loadType];
              const own = problems(`${d}.${e}`);
              const title =
                found?.name ?? (choice.type === "new" ? choice.name : item.name) ?? "Sin nombre";
              const state = {
                existing: "✓ Reconocido",
                new: "+ Se creará",
                pending: "? Por confirmar",
                skip: "No se importa",
              }[choice.type];
              const field = (key: Exclude<keyof Targets, "notes">, label: string) => (
                <label className="flex flex-col gap-1 text-sm font-medium">
                  {label}
                  <input
                    value={item.targets[key]}
                    inputMode="decimal"
                    onChange={(event) => setTarget(d, e, key, event.target.value)}
                    className="input"
                  />
                </label>
              );
              return (
                <li key={e} className={`card flex flex-col gap-2 p-4 ${choice.type === "skip" ? "opacity-70" : ""}`}>
                  <p className="font-bold break-words">{title || "Sin nombre"}</p>
                  <p className="text-sm text-muted break-words">
                    {state}
                    {found && found.name !== item.name && ` · en la rutina: «${item.name}»`}
                  </p>
                  {choice.type !== "skip" && (
                    <>
                      <p className="text-sm">{summary(item, weight)}</p>
                      {item.targets.notes && (
                        <p className="text-sm text-muted whitespace-pre-line break-words">
                          {item.targets.notes}
                        </p>
                      )}
                      {item.warnings.map((warning) => (
                        <p key={warning} className="text-sm">
                          Aviso: {warning}
                        </p>
                      ))}
                      {own.map((problem) => (
                        <p key={problem.message} className="text-sm text-danger">
                          {problem.message}
                        </p>
                      ))}
                      <details>
                        <summary
                          className="cursor-pointer py-2 text-sm font-semibold"
                          aria-label={`Editar ${title}`}
                        >
                          Editar
                        </summary>
                        <div className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-4">
                          {field("target_sets", "Series")}
                          {field("target_reps_min", "Reps mín.")}
                          {field("target_reps_max", "Reps máx.")}
                          {field("target_weight_kg", `${weight} (kg)`)}
                          {field("rest_seconds", "Descanso (s)")}
                          {field("target_rir", "RIR")}
                          {field("target_rpe", "RPE")}
                        </div>
                        <label className="mt-3 flex flex-col gap-1 text-sm font-medium">
                          Notas
                          <textarea
                            value={item.targets.notes}
                            onChange={(event) => setTarget(d, e, "notes", event.target.value)}
                            rows={2}
                            className="input"
                          />
                        </label>
                        <button
                          type="button"
                          className="btn mt-3 text-danger"
                          onClick={() => setDay(d, { exercises: day.exercises.filter((_, i) => i !== e) })}
                        >
                          Quitar de este día
                        </button>
                      </details>
                    </>
                  )}
                </li>
              );
            })}
          </ol>
          {!day.exercises.length && <p className="text-sm text-muted">Día sin ejercicios.</p>}
        </section>
      ))}

      <div className="card flex flex-col gap-3 p-4">
        {repeated && (
          <label className="flex items-start gap-3 text-sm">
            <input
              type="checkbox"
              className="mt-0.5 size-6 shrink-0"
              checked={!needsConfirmation}
              onChange={(event) => setAcceptedName(event.target.checked ? name : "")}
            />
            <span>
              Ya tienes una rutina llamada «{name}». Quiero guardar esta como otra rutina nueva (la
              anterior no cambia).
            </span>
          </label>
        )}
        <p className="text-sm" aria-live="polite">
          {errors.length
            ? `Antes de guardar, corrige ${count(errors.length, "cosa", "cosas")}: ${errors[0].message}`
            : needsConfirmation
              ? "Marca la casilla o cambia el nombre."
              : "Todo listo. Se creará una rutina nueva; tu historial no cambia."}
        </p>
        <Feedback error={saveError} />
        <button
          type="button"
          className="btn btn-primary"
          disabled={!payload || needsConfirmation || saving}
          onClick={save}
        >
          {saving ? "Guardando…" : "Guardar rutina"}
        </button>
        <button type="button" className="btn" disabled={saving} onClick={() => onChange(null)}>
          Descartar y empezar de nuevo
        </button>
      </div>
    </div>
  );
}
