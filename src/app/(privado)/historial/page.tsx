import { ChevronDown, ChevronLeft, ChevronRight, SlidersHorizontal, Trophy } from "lucide-react";
import Form from "next/form";
import Link from "next/link";
import { EmptyState } from "@/components/ui";
import {
  listHistory,
  listMarks,
  listRoutineNames,
  PAGE_SIZE,
  type DoneWorkout,
  type PersonalRecord,
} from "@/features/stats/data";
import { historyHref, parseFilters, type SearchParams } from "@/features/stats/filters";
import { HistoryHeader } from "@/features/stats/history-header";
import { SetList } from "@/features/stats/set-list";
import { clock, describeSet } from "@/features/workouts/records";
import { getTimeZone } from "@/lib/time-zone";

const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;

export const metadata = { title: "Historial" };

export default async function HistoryPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const filters = parseFilters(await searchParams);
  const timeZone = await getTimeZone();
  const [{ workouts, total, records }, routines, marks] = await Promise.all([
    listHistory(filters, timeZone),
    listRoutineNames(),
    listMarks(),
  ]);
  const exercises = [...new Map(marks.map((m) => [m.exercise, m.exercise_name]))].sort((a, b) =>
    a[1].localeCompare(b[1], "es"),
  );
  const narrowed = !!(filters.exercise || filters.routine || filters.from || filters.to);
  const filtering = narrowed || !!filters.search;
  const pages = Math.ceil(total / PAGE_SIZE);
  const date = new Intl.DateTimeFormat("es-ES", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone,
  });

  return (
    <>
      <HistoryHeader current="lista" />

      <div className="grid items-start gap-5 lg:grid-cols-[18rem_minmax(0,1fr)]">
        <Form key={historyHref(filters, 1)} action="/historial" className="card flex flex-col gap-3 p-3">
          <label className="flex flex-col gap-1 text-sm font-semibold">
            Buscar
            <input
              type="search"
              name="q"
              defaultValue={filters.search}
              maxLength={80}
              placeholder="Nombre, ejercicio o nota"
              className="input font-normal"
            />
          </label>
          <details className="group" open={narrowed}>
            <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 text-sm font-semibold">
              <SlidersHorizontal aria-hidden size={18} />
              <span className="flex-1">Filtros</span>
              <ChevronDown aria-hidden size={18} className="group-open:rotate-180" />
            </summary>
            <div className="grid gap-3 pt-1 sm:grid-cols-2 lg:grid-cols-1">
              <label className="flex flex-col gap-1 text-sm">
                Rutina
                <select name="rutina" defaultValue={filters.routine} className="input">
                  <option value="">Todas</option>
                  <option value="libre">Entrenamientos libres</option>
                  {routines.map((routine) => (
                    <option key={routine.id} value={routine.id}>
                      {routine.name}
                      {routine.is_archived ? " (archivada)" : ""}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex flex-col gap-1 text-sm">
                Ejercicio
                <select name="ejercicio" defaultValue={filters.exercise} className="input">
                  <option value="">Todos</option>
                  {exercises.map(([id, name]) => (
                    <option key={id} value={id}>
                      {name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex flex-col gap-1 text-sm">
                Desde
                <input type="date" name="desde" defaultValue={filters.from} className="input" />
              </label>
              <label className="flex flex-col gap-1 text-sm">
                Hasta
                <input type="date" name="hasta" defaultValue={filters.to} className="input" />
              </label>
            </div>
          </details>
          <button type="submit" className="btn btn-primary">
            Buscar
          </button>
          {filtering && (
            <Link href="/historial" className="btn">
              Quitar filtros
            </Link>
          )}
        </Form>

        <section aria-label="Entrenamientos" className="flex min-w-0 flex-col gap-3">
          {workouts.length === 0 ? (
            filtering || filters.page > 1 ? (
              <EmptyState title="Nada coincide">
                Prueba con otras fechas u otro texto, o{" "}
                <Link href="/historial" className="underline">
                  mira todo el historial
                </Link>
                .
              </EmptyState>
            ) : (
              <EmptyState title="Sin entrenamientos todavía">
                Aquí aparecerán los que termines.{" "}
                <Link href="/entrenar" className="underline">
                  Empezar uno
                </Link>
              </EmptyState>
            )
          ) : (
            <>
              <p role="status" className="text-sm text-muted">
                {plural(total, "entrenamiento", "entrenamientos")}
                {filtering ? " con esos filtros" : ""}
              </p>
              <ul className="flex flex-col gap-3">
                {workouts.map((workout) => (
                  <WorkoutCard
                    key={workout.id}
                    workout={workout}
                    when={date.format(new Date(workout.startedAt))}
                    records={records.filter((r) => r.sessionId === workout.id)}
                  />
                ))}
              </ul>
            </>
          )}
          {pages > 1 && (
            <nav aria-label="Páginas del historial" className="flex items-center justify-between gap-2">
              {filters.page > 1 ? (
                <Link href={historyHref(filters, filters.page - 1)} className="btn">
                  <ChevronLeft aria-hidden size={18} />
                  Recientes
                </Link>
              ) : (
                <span />
              )}
              <span className="text-sm text-muted">
                {filters.page} de {pages}
              </span>
              {filters.page < pages ? (
                <Link href={historyHref(filters, filters.page + 1)} className="btn">
                  Anteriores
                  <ChevronRight aria-hidden size={18} />
                </Link>
              ) : (
                <span />
              )}
            </nav>
          )}
        </section>
      </div>
    </>
  );
}

function WorkoutCard({
  workout,
  when,
  records,
}: {
  workout: DoneWorkout;
  when: string;
  records: PersonalRecord[];
}) {
  const sets = workout.exercises.flatMap((e) => e.sets).filter((s) => !s.warmup).length;
  return (
    <li className="card flex flex-col">
      <Link
        href={`/entrenar/${workout.id}`}
        className="flex items-center gap-3 rounded-t-2xl p-4 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent-ink"
      >
        <span className="min-w-0 flex-1">
          <span className="block text-sm text-muted first-letter:uppercase">{when}</span>
          <span className="block text-lg font-bold break-words">{workout.name}</span>
          <span className="block text-sm text-muted">
            {clock(workout.durationSeconds)} ·{" "}
            {plural(workout.exercises.length, "ejercicio", "ejercicios")} ·{" "}
            {plural(sets, "serie", "series")}
          </span>
        </span>
        <ChevronRight aria-hidden className="shrink-0 text-muted" />
      </Link>

      {records.length > 0 && (
        <ul aria-label="Récords" className="flex flex-col gap-0.5 px-4 pb-3 text-sm">
          {records.map((record, index) => (
            <li key={index} className="flex items-start gap-1.5">
              <Trophy aria-hidden size={15} className="mt-0.5 shrink-0 text-gold-ink" />
              <span className="min-w-0 break-words">
                {record.exerciseName}: <strong>{describeSet(record, record.loadType)}</strong>
              </span>
            </li>
          ))}
        </ul>
      )}

      <details className="group border-t border-line">
        <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2 px-4 text-sm font-semibold">
          <span className="flex-1">Series y notas</span>
          <ChevronDown aria-hidden size={18} className="group-open:rotate-180" />
        </summary>
        <div className="flex flex-col gap-3 px-4 pb-4">
          {workout.exercises.length === 0 && (
            <p className="text-sm text-muted">No hay series marcadas como hechas.</p>
          )}
          <div className="grid gap-3 sm:grid-cols-2">
            {workout.exercises.map((exercise) => (
              <div key={exercise.rowId} className="min-w-0">
                <Link
                  href={`/ejercicios/${exercise.exerciseId}/evolucion`}
                  className="inline-block py-1 font-semibold break-words underline decoration-accent-ink underline-offset-4"
                >
                  {exercise.name}
                </Link>
                <SetList sets={exercise.sets} loadType={exercise.loadType} />
                {exercise.notes && (
                  <p className="text-sm whitespace-pre-line text-muted">Nota: {exercise.notes}</p>
                )}
              </div>
            ))}
          </div>
          {workout.notes && (
            <p className="text-sm whitespace-pre-line">
              <strong>Notas:</strong> {workout.notes}
            </p>
          )}
        </div>
      </details>
    </li>
  );
}
