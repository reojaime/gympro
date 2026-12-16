"use client";

import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { MUSCLES, normalize, type Muscle } from "@/features/exercises/catalog";

export type ExerciseRecords = {
  key: string;
  exerciseId: string;
  name: string;
  muscle: Muscle;
  /** Aclaración cuando el ejercicio tiene registros con más de un tipo de carga. */
  load: string;
  href: string;
  records: { label: string; text: string; date: string; sessionId: string }[];
};

/** Récords actuales de cada ejercicio, con buscador y filtro por músculo. */
export function RecordBrowser({ exercises }: { exercises: ExerciseRecords[] }) {
  const [query, setQuery] = useState("");
  const [muscle, setMuscle] = useState("");
  const words = normalize(query).split(/\s+/).filter(Boolean);
  const shown = exercises.filter(
    (e) =>
      (!muscle || e.muscle === muscle) &&
      words.every((word) => normalize(e.name).includes(word)),
  );
  const muscles = (Object.keys(MUSCLES) as Muscle[]).filter((m) =>
    exercises.some((e) => e.muscle === m),
  );

  return (
    <div className="flex flex-col gap-3">
      <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_14rem]">
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          aria-label="Buscar ejercicio"
          placeholder="Buscar ejercicio"
          className="input"
        />
        <select
          value={muscle}
          onChange={(event) => setMuscle(event.target.value)}
          aria-label="Grupo muscular"
          className="input"
        >
          <option value="">Todos los músculos</option>
          {muscles.map((m) => (
            <option key={m} value={m}>
              {MUSCLES[m]}
            </option>
          ))}
        </select>
      </div>

      {shown.length === 0 ? (
        <p role="status" className="card p-4 text-sm text-muted">
          Ningún ejercicio con récords coincide.
        </p>
      ) : (
        <ul className="grid items-start gap-3 sm:grid-cols-2">
          {shown.map((exercise) => (
            <li key={exercise.key} className="card flex flex-col">
              <Link
                href={exercise.href}
                className="flex min-h-14 items-center gap-2 rounded-t-2xl px-4 pt-2 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent-ink"
              >
                <span className="min-w-0 flex-1">
                  <span className="block font-bold break-words">{exercise.name}</span>
                  <span className="text-sm text-muted">
                    {MUSCLES[exercise.muscle]}
                    {exercise.load && ` · ${exercise.load}`}
                  </span>
                </span>
                <ChevronRight aria-hidden className="shrink-0 text-muted" />
              </Link>
              <ul className="flex flex-col px-4 pt-1 pb-3">
                {exercise.records.map((record) => (
                  <li key={record.label} className="flex flex-wrap items-baseline gap-x-2">
                    <span className="text-sm text-muted">{record.label}</span>
                    <strong className="tabular-nums">{record.text}</strong>
                    <Link href={`/entrenar/${record.sessionId}`} className="py-1 text-sm underline">
                      {record.date}
                    </Link>
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
