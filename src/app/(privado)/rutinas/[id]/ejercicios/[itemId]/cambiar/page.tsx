import { notFound } from "next/navigation";
import { PageHeader } from "@/components/ui";
import { ExerciseBrowser } from "@/features/exercises/exercise-browser";
import { listExercises } from "@/features/exercises/data";
import { exerciseName, getRoutine } from "@/features/routines/data";

export const metadata = { title: "Cambiar ejercicio" };

export default async function ReplaceExercisePage({
  params,
}: {
  params: Promise<{ id: string; itemId: string }>;
}) {
  const { id, itemId } = await params;
  const routine = await getRoutine(id);
  const item = routine.routine_days
    .flatMap((day) => day.routine_exercises)
    .find((exercise) => exercise.id === itemId);
  if (!item) notFound();
  const exercises = await listExercises();

  return (
    <>
      <PageHeader
        title="Cambiar ejercicio"
        back={{ href: `/rutinas/${id}/ejercicios/${itemId}`, label: exerciseName(item) }}
      >
        Elige el que quieres en lugar de «{exerciseName(item)}». Se conservan las series,
        repeticiones, esfuerzo, descanso y notas; el peso objetivo se borra.
      </PageHeader>
      <ExerciseBrowser exercises={exercises} replace={{ routineId: id, itemId }} />
    </>
  );
}
