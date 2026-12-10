import { randomUUID } from "node:crypto";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/ui";
import { ExerciseBrowser } from "@/features/exercises/exercise-browser";
import { listExercises } from "@/features/exercises/data";
import { getRoutine } from "@/features/routines/data";

export const metadata = { title: "Añadir ejercicio a la rutina" };

export default async function AddExercisePage({
  params,
}: {
  params: Promise<{ id: string; dayId: string }>;
}) {
  const { id, dayId } = await params;
  const routine = await getRoutine(id);
  const day = routine.routine_days.find((item) => item.id === dayId);
  if (!day) notFound();
  const exercises = await listExercises();
  const itemIds = Object.fromEntries(exercises.map((exercise) => [exercise.id, randomUUID()]));

  return (
    <>
      <PageHeader title="Añadir ejercicio" back={{ href: `/rutinas/${id}`, label: routine.name }}>
        Se añadirá a «{day.name}».
      </PageHeader>
      <ExerciseBrowser exercises={exercises} pick={{ routineId: id, dayId, itemIds }} />
    </>
  );
}
