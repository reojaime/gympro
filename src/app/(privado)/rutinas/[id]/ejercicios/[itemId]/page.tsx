import { ArrowLeftRight } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionButton, PageHeader } from "@/components/ui";
import { removeExercise } from "@/features/routines/actions";
import { exerciseName, getRoutine } from "@/features/routines/data";
import { TargetForm } from "@/features/routines/forms";
import { OwnerField } from "@/features/auth/account-guard";

export const metadata = { title: "Ejercicio de la rutina" };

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
      <Link href={`/rutinas/${id}/ejercicios/${itemId}/cambiar`} className="btn self-start">
        <ArrowLeftRight aria-hidden size={20} />
        Cambiar ejercicio
      </Link>
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <TargetForm key={item.id} routineId={id} item={item} />
      <details className="card p-4">
        <summary className="flex min-h-10 cursor-pointer items-center font-semibold text-danger">
          Quitar de la rutina
        </summary>
        <form action={removeExercise} className="mt-2 flex flex-col gap-2">
          <OwnerField />
          <input type="hidden" name="routine_id" value={id} />
          <input type="hidden" name="id" value={item.id} />
          <p className="text-sm text-muted">Tus entrenamientos ya registrados se conservan.</p>
          <ActionButton className="btn text-danger">Sí, quitarlo de la rutina</ActionButton>
        </form>
      </details>
      </div>
    </>
  );
}
