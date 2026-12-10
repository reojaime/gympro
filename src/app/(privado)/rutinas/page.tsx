import { randomUUID } from "node:crypto";
import { ChevronRight, Sparkles } from "lucide-react";
import Link from "next/link";
import { EmptyState, PageHeader } from "@/components/ui";
import { listRoutines, type RoutineSummary } from "@/features/routines/data";
import { NewRoutineForm } from "@/features/routines/forms";

function plural(n: number, word: string) {
  return `${n} ${word}${n === 1 ? "" : "s"}`;
}

function RoutineLink({ routine }: { routine: RoutineSummary }) {
  const exercises = routine.routine_days.reduce(
    (total, day) => total + (day.routine_exercises[0]?.count ?? 0),
    0,
  );
  return (
    <Link href={`/rutinas/${routine.id}`} className="card flex items-center gap-3 p-4">
      <span className="min-w-0 flex-1">
        <span className="block text-lg font-bold break-words">{routine.name}</span>
        <span className="text-sm text-muted">
          {plural(routine.routine_days.length, "día")} · {plural(exercises, "ejercicio")}
        </span>
      </span>
      <ChevronRight aria-hidden className="text-accent" />
    </Link>
  );
}

export const metadata = { title: "Rutinas" };

export default async function RoutinesPage() {
  const routines = await listRoutines();
  const active = routines.filter((routine) => !routine.is_archived);
  const archived = routines.filter((routine) => routine.is_archived);
  const newId = randomUUID();

  return (
    <>
      <PageHeader title="Rutinas" />
      <Link href="/rutinas/importar" className="btn btn-primary self-start">
        <Sparkles aria-hidden size={18} />
        Importar rutina desde IA
      </Link>
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <div className="flex min-w-0 flex-col gap-5">
      {active.length === 0 ? (

        <EmptyState title="Todavía no tienes rutinas">
          Crea la primera con el formulario «Nueva rutina» y añade los ejercicios de cada día.
        </EmptyState>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {active.map((routine) => (
            <li key={routine.id}>
              <RoutineLink routine={routine} />
            </li>
          ))}
        </ul>
      )}
      {archived.length > 0 && (
        <details>
          <summary className="cursor-pointer py-2 font-semibold text-muted">
            Archivadas ({archived.length})
          </summary>
          <ul className="mt-2 grid gap-3 sm:grid-cols-2">
            {archived.map((routine) => (
              <li key={routine.id}>
                <RoutineLink routine={routine} />
              </li>
            ))}
          </ul>
        </details>
      )}
      </div>
      <NewRoutineForm key={newId} id={newId} />
      </div>
    </>
  );
}
