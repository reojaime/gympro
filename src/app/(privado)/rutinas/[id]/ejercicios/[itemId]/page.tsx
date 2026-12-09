import { notFound } from "next/navigation";
import { ActionButton, PageHeader } from "@/components/ui";
import { removeExercise } from "@/features/routines/actions";
import { exerciseName, getRoutine } from "@/features/routines/data";
import { TargetForm } from "@/features/routines/forms";

export default async function RoutineExercisePage({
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

  return (
    <>
      <PageHeader title={exerciseName(item)} back={{ href: `/rutinas/${id}`, label: routine.name }} />
      <TargetForm key={item.id} routineId={id} item={item} />
      <form action={removeExercise} className="flex flex-col">
        <input type="hidden" name="routine_id" value={id} />
        <input type="hidden" name="id" value={item.id} />
        <ActionButton className="btn text-danger">Quitar de la rutina</ActionButton>
      </form>
    </>
  );
}
