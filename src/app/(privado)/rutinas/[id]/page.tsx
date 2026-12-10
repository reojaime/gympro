import { randomUUID } from "node:crypto";
import { ArrowDown, ArrowUp, Plus } from "lucide-react";
import Link from "next/link";
import { ActionButton, PageHeader } from "@/components/ui";
import {
  addDay,
  deleteDay,
  deleteRoutine,
  duplicateRoutine,
  moveDay,
  moveExercise,
  renameDay,
  setRoutineArchived,
} from "@/features/routines/actions";
import { exerciseName, getRoutine, type RoutineExercise } from "@/features/routines/data";
import { RoutineForm } from "@/features/routines/forms";

const ICON_BUTTON = "flex size-11 items-center justify-center text-muted disabled:opacity-25";

function summary(item: RoutineExercise) {
  const reps =
    item.target_reps_min === item.target_reps_max
      ? item.target_reps_min
      : `${item.target_reps_min}–${item.target_reps_max}`;
  const weight =
    item.target_weight_kg === null
      ? ""
      : ` · ${item.target_weight_kg.toLocaleString("es-ES")} kg`;
  return `${item.target_sets} × ${reps}${weight} · ${item.rest_seconds} s`;
}

function MoveButtons({
  action,
  fields,
  label,
  first,
  last,
}: {
  action: (formData: FormData) => Promise<void>;
  fields: Record<string, string>;
  label: string;
  first: boolean;
  last: boolean;
}) {
  return (
    <form action={action} className="flex">
      {Object.entries(fields).map(([name, value]) => (
        <input key={name} type="hidden" name={name} value={value} />
      ))}
      <ActionButton name="direction" value="up" disabled={first} aria-label={`Subir ${label}`} className={ICON_BUTTON}>
        <ArrowUp aria-hidden size={18} />
      </ActionButton>
      <ActionButton name="direction" value="down" disabled={last} aria-label={`Bajar ${label}`} className={ICON_BUTTON}>
        <ArrowDown aria-hidden size={18} />
      </ActionButton>
    </form>
  );
}

export const metadata = { title: "Rutina" };

export default async function RoutinePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const routine = await getRoutine(id);
  const days = routine.routine_days;

  return (
    <>
      <PageHeader title={routine.name} back={{ href: "/rutinas", label: "Rutinas" }}>
        {routine.is_archived ? "Archivada" : routine.notes || undefined}
      </PageHeader>

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <div className="flex min-w-0 flex-col gap-4">
      <div className="grid items-start gap-4 xl:grid-cols-2">
      {days.map((day, dayIndex) => (
        <section key={day.id} aria-label={day.name} className="card overflow-hidden">
          <div className="flex items-center gap-2 border-b border-line bg-raised py-1 pr-1 pl-4">
            <h2 className="min-w-0 flex-1 text-lg font-bold break-words">{day.name}</h2>
            {days.length > 1 && (
              <MoveButtons
                action={moveDay}
                fields={{ routine_id: id, id: day.id }}
                label={day.name}
                first={dayIndex === 0}
                last={dayIndex === days.length - 1}
              />
            )}
          </div>

          {day.routine_exercises.length === 0 ? (
            <p className="px-4 py-5 text-sm text-muted">Este día no tiene ejercicios.</p>
          ) : (
            <ol className="divide-y divide-line">
              {day.routine_exercises.map((item, index) => (
                <li key={item.id} className="flex items-center gap-1 pr-1">
                  <Link href={`/rutinas/${id}/ejercicios/${item.id}`} className="min-w-0 flex-1 py-3 pl-4">
                    <span className="block font-semibold">{exerciseName(item)}</span>
                    <span className="text-sm text-muted">{summary(item)}</span>
                  </Link>
                  <MoveButtons
                    action={moveExercise}
                    fields={{ routine_id: id, day_id: day.id, id: item.id }}
                    label={exerciseName(item)}
                    first={index === 0}
                    last={index === day.routine_exercises.length - 1}
                  />
                </li>
              ))}
            </ol>
          )}

          <div className="flex flex-col gap-2 border-t border-line p-3">
            <Link href={`/rutinas/${id}/dias/${day.id}`} className="btn btn-primary">
              <Plus aria-hidden size={20} />
              Añadir ejercicio
            </Link>
            <details>
              <summary className="cursor-pointer py-2 text-sm text-muted">Opciones del día</summary>
              <form action={renameDay} className="mt-2 flex gap-2">
                <input type="hidden" name="routine_id" value={id} />
                <input type="hidden" name="id" value={day.id} />
                <input
                  name="name"
                  aria-label="Nombre del día"
                  defaultValue={day.name}
                  maxLength={80}
                  pattern=".*\S.*"
                  required
                  className="input"
                />
                <ActionButton>Guardar</ActionButton>
              </form>
              <details className="mt-3">
                <summary className="cursor-pointer py-2 text-sm text-danger">Eliminar día</summary>
                <form action={deleteDay} className="mt-2 flex flex-col">
                  <input type="hidden" name="routine_id" value={id} />
                  <input type="hidden" name="id" value={day.id} />
                  <ActionButton className="btn text-danger">
                    Sí, eliminar «{day.name}» y sus ejercicios
                  </ActionButton>
                </form>
              </details>
            </details>
          </div>
        </section>
      ))}
      </div>

      <form action={addDay} className="flex flex-col">
        <input type="hidden" name="routine_id" value={id} />
        <input type="hidden" name="id" value={randomUUID()} />
        <ActionButton>
          <Plus aria-hidden size={20} />
          Añadir día
        </ActionButton>
      </form>
      </div>

      <details className="card p-4">
        <summary className="cursor-pointer font-semibold">Opciones de la rutina</summary>
        <div className="mt-4 flex flex-col gap-4">
          <RoutineForm
            key={routine.id}
            id={id}
            name={routine.name}
            notes={routine.notes}
            updatedAt={routine.updated_at}
          />
          <form action={duplicateRoutine} className="flex flex-col">
            <input type="hidden" name="id" value={id} />
            <input type="hidden" name="new_id" value={randomUUID()} />
            <ActionButton>Duplicar rutina</ActionButton>
          </form>
          <form action={setRoutineArchived} className="flex flex-col">
            <input type="hidden" name="id" value={id} />
            <input type="hidden" name="archived" value={String(!routine.is_archived)} />
            <ActionButton>{routine.is_archived ? "Recuperar rutina" : "Archivar rutina"}</ActionButton>
          </form>
          <details>
            <summary className="cursor-pointer py-2 text-sm text-danger">Eliminar rutina</summary>
            <form action={deleteRoutine} className="mt-2 flex flex-col gap-2">
              <input type="hidden" name="id" value={id} />
              <p className="text-sm text-muted">
                No se puede deshacer. Tus entrenamientos ya registrados se conservan.
              </p>
              <ActionButton className="btn text-danger">Sí, eliminar la rutina</ActionButton>
            </form>
          </details>
        </div>
      </details>
      </div>
    </>
  );
}
