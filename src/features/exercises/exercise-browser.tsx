"use client";

import { ChartLine, Pencil, Plus, Star } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { ActionButton, EmptyState } from "@/components/ui";
import { addExercise, replaceExercise } from "@/features/routines/actions";
import { toggleFavorite } from "./actions";
import { EQUIPMENT, filterExercises, MUSCLES, type Exercise } from "./catalog";
import { OwnerField } from "@/features/auth/account-guard";

/**
 * Lista con búsqueda y filtros. Con `pick`, cada ejercicio se puede añadir a un
 * día de una rutina; con `replace`, ponerlo en lugar de otro.
 */
export function ExerciseBrowser({
  exercises,
  pick,
  replace,
}: {
  exercises: Exercise[];
  /** itemIds: identificador por ejercicio, para que un reintento no lo duplique. */
  pick?: { routineId: string; dayId: string; itemIds: Record<string, string> };
  replace?: { routineId: string; itemId: string };
}) {
  const choosing = Boolean(pick || replace);
  const [query, setQuery] = useState("");
  const [muscle, setMuscle] = useState("");
  const [equipment, setEquipment] = useState("");
  const [favorites, setFavorites] = useState(false);
  const results = filterExercises(exercises, { query, muscle, equipment, favorites });

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-2 lg:flex-row">
      <input
        type="search"
        aria-label="Buscar ejercicio"
        placeholder="Buscar ejercicio"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        className="input lg:flex-1"
      />
      <div className="flex gap-2 lg:w-[26rem]">
        <select
          aria-label="Filtrar por músculo"
          value={muscle}
          onChange={(event) => setMuscle(event.target.value)}
          className="input min-w-0"
        >
          <option value="">Músculo</option>
          {Object.entries(MUSCLES).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
        <select
          aria-label="Filtrar por equipamiento"
          value={equipment}
          onChange={(event) => setEquipment(event.target.value)}
          className="input min-w-0"
        >
          <option value="">Equipo</option>
          {Object.entries(EQUIPMENT).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
        <button
          type="button"
          aria-pressed={favorites}
          aria-label="Solo favoritos"
          onClick={() => setFavorites(!favorites)}
          className={`btn shrink-0 ${favorites ? "btn-primary" : ""}`}
        >
          <Star aria-hidden size={20} fill={favorites ? "currentColor" : "none"} />
        </button>
      </div>
      </div>

      <p aria-live="polite" className="text-sm text-muted">
        {results.length} {results.length === 1 ? "ejercicio" : "ejercicios"}
      </p>

      {results.length === 0 ? (
        <EmptyState title="Sin resultados">Prueba con otra búsqueda o quita filtros.</EmptyState>
      ) : (
        <ul className="grid gap-2 md:grid-cols-2 xl:grid-cols-3">
          {results.map((exercise) => (
            <li key={exercise.id} className="card flex items-center gap-1 py-2 pr-2 pl-4">
              {(() => {
                const text = (
                  <>
                    <span className="block font-semibold break-words">{exercise.name}</span>
                    <span className="text-sm text-muted">
                      {MUSCLES[exercise.primary_muscle]} · {EQUIPMENT[exercise.equipment]}
                      {exercise.custom && <span className="text-accent-ink"> · Tuyo</span>}
                    </span>
                  </>
                );
                // Al elegir ejercicios para una rutina, tocar el nombre no debe sacarte de ahí.
                return choosing ? (
                  <div className="min-w-0 flex-1">{text}</div>
                ) : (
                  <Link
                    href={`/ejercicios/${exercise.id}/evolucion`}
                    className="min-w-0 flex-1 rounded-lg py-1 focus-visible:outline-2 focus-visible:outline-accent-ink"
                  >
                    {text}
                    <ChartLine aria-label="Ver evolución" size={15} className="ml-2 inline text-accent-ink" />
                  </Link>
                );
              })()}
              {exercise.custom && !choosing && (
                <Link
                  href={`/ejercicios/${exercise.id}`}
                  aria-label={`Editar ${exercise.name}`}
                  className="flex size-12 items-center justify-center text-muted"
                >
                  <Pencil aria-hidden size={18} />
                </Link>
              )}
              <form action={toggleFavorite}>
                <OwnerField />
                <input type="hidden" name="id" value={exercise.id} />
                <input type="hidden" name="custom" value={String(exercise.custom)} />
                <input type="hidden" name="favorite" value={String(exercise.favorite)} />
                <ActionButton
                  aria-label={`${exercise.favorite ? "Quitar de" : "Añadir a"} favoritos: ${exercise.name}`}
                  className={`flex size-12 items-center justify-center disabled:opacity-40 ${exercise.favorite ? "text-accent-ink" : "text-muted"}`}
                >
                  <Star aria-hidden size={20} fill={exercise.favorite ? "currentColor" : "none"} />
                </ActionButton>
              </form>
              {replace && (
                <form action={replaceExercise}>
                  <OwnerField />
                  <input type="hidden" name="routine_id" value={replace.routineId} />
                  <input type="hidden" name="id" value={replace.itemId} />
                  <input type="hidden" name="exercise_id" value={exercise.id} />
                  <input type="hidden" name="custom" value={String(exercise.custom)} />
                  <ActionButton aria-label={`Elegir ${exercise.name}`} className="btn btn-primary px-3">
                    Elegir
                  </ActionButton>
                </form>
              )}
              {pick && (
                <form action={addExercise}>
                  <OwnerField />
                  <input type="hidden" name="routine_id" value={pick.routineId} />
                  <input type="hidden" name="day_id" value={pick.dayId} />
                  <input type="hidden" name="item_id" value={pick.itemIds[exercise.id]} />
                  <input type="hidden" name="exercise_id" value={exercise.id} />
                  <input type="hidden" name="custom" value={String(exercise.custom)} />
                  <ActionButton aria-label={`Añadir ${exercise.name}`} className="btn btn-primary px-3">
                    <Plus aria-hidden size={20} />
                  </ActionButton>
                </form>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
