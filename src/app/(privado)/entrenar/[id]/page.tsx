import { getSetups, listExercises } from "@/features/exercises/data";
import { getHistory, getWorkout } from "@/features/workouts/data";
import { Logger } from "@/features/workouts/logger";
import { PendingChanges } from "@/features/workouts/pending";
import { Summary } from "@/features/workouts/summary";
import { getTimeZone } from "@/lib/time-zone";
import { userDb } from "@/lib/user-db";

export const metadata = { title: "Entrenamiento" };

export default async function WorkoutPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ editar?: string; fin?: string }>;
}) {
  const [{ id }, { editar, fin }, { user }] = await Promise.all([params, searchParams, userDb()]);
  const workout = await getWorkout(id);
  const { status, startedAt } = workout.session;
  const open = status === "active" || status === "paused";
  const correcting = status === "completed" && editar === "1";
  // Durante el entrenamiento, todo lo anterior; al revisarlo, lo anterior a ese día.
  const history = await getHistory(
    workout.exercises.map((e) => e.exerciseId),
    { exclude: id, before: open ? undefined : startedAt },
  );

  if (open || correcting) {
    return (
      <Logger
        key={`${id}:${correcting}`}
        userId={user.id}
        initial={workout}
        history={history}
        library={await listExercises()}
        setups={await getSetups()}
        historyMode={correcting}
      />
    );
  }
  return (
    <>
      <PendingChanges userId={user.id} workout={workout} />
      <Summary
        workout={workout}
        before={history}
        justFinished={fin === "1"}
        timeZone={await getTimeZone()}
      />
    </>
  );
}
