import { Plus } from "lucide-react";
import Link from "next/link";
import { PageHeader } from "@/components/ui";
import { ExerciseBrowser } from "@/features/exercises/exercise-browser";
import { listArchivedExercises, listExercises } from "@/features/exercises/data";

export const metadata = { title: "Ejercicios" };

export default async function ExercisesPage() {
  const [exercises, archived] = await Promise.all([listExercises(), listArchivedExercises()]);

  return (
    <>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <PageHeader title="Ejercicios" />
        <Link href="/ejercicios/nuevo" className="btn btn-primary">
          <Plus aria-hidden size={20} />
          Crear ejercicio
        </Link>
      </div>
      <ExerciseBrowser exercises={exercises} />
      {archived.length > 0 && (
        <details className="card p-4">
          <summary className="cursor-pointer font-semibold">Archivados ({archived.length})</summary>
          <ul className="mt-2">
            {archived.map((exercise) => (
              <li key={exercise.id} className="flex flex-wrap items-center gap-x-4">
                <span className="min-w-0 flex-1 py-2 break-words">{exercise.name}</span>
                <Link href={`/ejercicios/${exercise.id}/evolucion`} className="py-2 underline">
                  Evolución
                </Link>
                <Link href={`/ejercicios/${exercise.id}`} className="py-2 underline">
                  Editar
                </Link>
              </li>
            ))}
          </ul>
        </details>
      )}
    </>
  );
}
