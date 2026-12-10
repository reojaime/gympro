"use client";

import { useState } from "react";
import {
  EQUIPMENT,
  filterExercises,
  LOAD_TYPES,
  MUSCLES,
  type Exercise,
} from "@/features/exercises/catalog";
import { matchExercise } from "./match";
import type { ImportExercise } from "./parse";
import type { Choice } from "./plan";

const describe = (exercise: Exercise) =>
  `${MUSCLES[exercise.primary_muscle]} · ${EQUIPMENT[exercise.equipment]}${exercise.custom ? " · tuyo" : ""}`;

function Option({ exercise, onPick }: { exercise: Exercise; onPick: () => void }) {
  return (
    <li>
      <button type="button" onClick={onPick} className="btn w-full flex-col items-start! gap-0! py-2 text-left">
        <span>{exercise.name}</span>
        <span className="text-xs font-normal text-muted">{describe(exercise)}</span>
      </button>
    </li>
  );
}

function Select<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: Record<T, string>;
  onChange: (value: T) => void;
}) {
  return (
    <label className="flex flex-col gap-2 text-sm font-medium">
      {label}
      <select value={value} onChange={(event) => onChange(event.target.value as T)} className="input">
        {!value && <option value="">Elige…</option>}
        {Object.entries<string>(options).map(([key, text]) => (
          <option key={key} value={key}>
            {text}
          </option>
        ))}
      </select>
    </label>
  );
}

/** Un ejercicio que GYMPRO no ha podido identificar: la persona decide qué es. */
export function ExerciseChoice({
  item,
  choice,
  exercises,
  onChoose,
}: {
  item: ImportExercise;
  choice: Choice;
  exercises: Exercise[];
  onChoose: (choice: Choice) => void;
}) {
  const [query, setQuery] = useState("");
  const title = item.name || "Ejercicio sin nombre";

  if (choice.type === "new") {
    return (
      <fieldset className="card flex flex-col gap-3 p-4">
        <legend className="sr-only">Crear el ejercicio {title}</legend>
        <p className="font-bold break-words">Ejercicio nuevo para «{title}»</p>
        <label className="flex flex-col gap-2 text-sm font-medium">
          Nombre
          <input
            value={choice.name}
            maxLength={80}
            onChange={(event) => onChoose({ ...choice, name: event.target.value })}
            className="input"
          />
        </label>
        <div className="grid gap-3 sm:grid-cols-3">
          <Select
            label="Músculo principal"
            value={choice.primary_muscle}
            options={MUSCLES}
            onChange={(primary_muscle) => onChoose({ ...choice, primary_muscle })}
          />
          <Select
            label="Material"
            value={choice.equipment}
            options={EQUIPMENT}
            onChange={(equipment) => onChoose({ ...choice, equipment })}
          />
          <Select
            label="Cómo cuenta el peso"
            value={choice.load_type}
            options={LOAD_TYPES}
            onChange={(load_type) => onChoose({ ...choice, load_type })}
          />
        </div>
        <button type="button" className="btn" onClick={() => onChoose({ type: "pending" })}>
          Elegir uno que ya existe
        </button>
      </fieldset>
    );
  }

  const byId = new Map(exercises.map((exercise) => [exercise.id, exercise]));
  const suggestions = matchExercise(item, exercises).candidates.flatMap((id) => byId.get(id) ?? []);
  const found = query.trim()
    ? filterExercises(exercises, { query, muscle: "", equipment: "", favorites: false }).slice(0, 8)
    : [];
  const pick = (exercise: Exercise) => onChoose({ type: "existing", id: exercise.id });

  return (
    <fieldset className="card flex flex-col gap-3 p-4">
      <legend className="sr-only">Qué ejercicio es {title}</legend>
      <p className="font-bold break-words">¿Qué ejercicio es «{title}»?</p>
      {suggestions.length > 0 && (
        <>
          <p className="text-sm text-muted">Se parece a estos. Elige solo si es el mismo:</p>
          <ul className="grid gap-2 sm:grid-cols-2">
            {suggestions.map((exercise) => (
              <Option key={exercise.id} exercise={exercise} onPick={() => pick(exercise)} />
            ))}
          </ul>
        </>
      )}
      <label className="flex flex-col gap-2 text-sm font-medium">
        Buscar en la biblioteca
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Por ejemplo, remo"
          className="input"
        />
      </label>
      {query.trim() && (
        <ul className="grid gap-2 sm:grid-cols-2" aria-live="polite">
          {found.map((exercise) => (
            <Option key={exercise.id} exercise={exercise} onPick={() => pick(exercise)} />
          ))}
          {!found.length && <li className="text-sm text-muted">No hay ninguno con ese nombre.</li>}
        </ul>
      )}
      <div className="grid gap-2 sm:grid-cols-2">
        <button
          type="button"
          className="btn"
          onClick={() =>
            onChoose({
              type: "new",
              id: crypto.randomUUID(),
              name: item.name.slice(0, 80),
              primary_muscle: item.muscle ?? "",
              equipment: item.equipment ?? "",
              load_type: item.load_type ?? "external",
            })
          }
        >
          Crear ejercicio propio
        </button>
        <button type="button" className="btn" onClick={() => onChoose({ type: "skip" })}>
          No importar este
        </button>
      </div>
    </fieldset>
  );
}
