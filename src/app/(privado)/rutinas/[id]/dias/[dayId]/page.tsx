import { notFound } from "next/navigation";
import { PageHeader } from "@/components/ui";
import { ExerciseBrowser } from "@/features/exercises/exercise-browser";
import { listExercises } from "@/features/exercises/data";
import { getRoutine } from "@/features/routines/data";

export default async function AddExercisePage({
  params,
}: {
  params: Promise<{ id: string; dayId: string }>;
}) {
  const { id, dayId } = await params;
  const routine = await getRoutine(id);
  const day = routine.routine_days.find((item) => item.id === dayId);
  if (!day) notFound();

  return (
    <>
      <PageHeader title="Añadir ejercicio" back={{ href: `/rutinas/${id}`, label: routine.name }}>
        Se añadirá a «{day.name}».
      </PageHeader>
      <ExerciseBrowser exercises={await listExercises()} pick={{ routineId: id, dayId }} />
    </>
  );
}
