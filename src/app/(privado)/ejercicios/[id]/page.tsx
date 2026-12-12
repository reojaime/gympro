import { notFound } from "next/navigation";
import { z } from "zod";
import { ActionButton, PageHeader } from "@/components/ui";
import { setExerciseArchived } from "@/features/exercises/actions";
import { getCustomExercise } from "@/features/exercises/data";
import { ExerciseForm } from "@/features/exercises/exercise-form";
import { OwnerField } from "@/features/auth/account-guard";

export const metadata = { title: "Editar ejercicio" };

export default async function EditExercisePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const exercise = z.guid().safeParse(id).success ? await getCustomExercise(id) : null;
  if (!exercise) notFound();

  return (
    <>
      <PageHeader title="Editar ejercicio" back={{ href: "/ejercicios", label: "Ejercicios" }} />
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <ExerciseForm id={id} mode="edit" initial={exercise} />
      <form action={setExerciseArchived} className="card flex flex-col gap-2 p-4">
        <OwnerField />
        <input type="hidden" name="id" value={id} />
        <input type="hidden" name="archived" value={String(!exercise.is_archived)} />
        <ActionButton>{exercise.is_archived ? "Recuperar ejercicio" : "Archivar ejercicio"}</ActionButton>
        <p className="text-sm text-muted">
          Archivar lo quita de la lista, pero se mantiene en tus rutinas e historial.
        </p>
      </form>
      </div>
    </>
  );
}
