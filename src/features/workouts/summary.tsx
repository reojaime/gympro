import { CircleCheck, Trophy } from "lucide-react";
import Link from "next/link";
import { ActionButton, PageHeader } from "@/components/ui";
import { deleteWorkout } from "./actions";
import {
  achievedRecords,
  clock,
  describeSet,
  elapsedSeconds,
  formatNumber,
  historyOf,
  setsOfExercise,
  totals,
} from "./records";
import type { History, Workout } from "./types";

/** Resumen de un entrenamiento cerrado. `before` es el historial anterior a él. */
export function Summary({
  workout,
  before,
  justFinished,
  timeZone,
}: {
  workout: Workout;
  before: History;
  justFinished: boolean;
  timeZone: string;
}) {
  const fullDate = new Intl.DateTimeFormat("es-ES", {
    dateStyle: "full",
    timeStyle: "short",
    timeZone,
  });
  const { session, exercises, sets } = workout;
  const cancelled = session.status === "cancelled";
  const total = totals(exercises, sets);
  const done = sets.filter((s) => s.completed);
  const unique = exercises.filter(
    (e, i) => exercises.findIndex((x) => x.exerciseId === e.exerciseId) === i,
  );
  const records = cancelled
    ? []
    : unique.flatMap((exercise) =>
        achievedRecords(
          setsOfExercise(exercises, sets, exercise.exerciseId),
          historyOf(before, exercise).bests,
          exercise.loadType,
        ).map((record) => ({ exercise, record })),
      );
  const stats = [
    ["Duración", clock(elapsedSeconds(session, 0))],
    ["Ejercicios", total.exercises],
    ["Series", total.sets],
    ["Repeticiones", total.reps],
  ];

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-4">
      <PageHeader title={session.name} back={{ href: "/historial", label: "Historial" }}>
        {fullDate.format(new Date(session.startedAt))}
      </PageHeader>

      {cancelled ? (
        <p className="card p-4">
          Entrenamiento cancelado. No cuenta en el historial ni en los récords.
        </p>
      ) : (
        justFinished && (
          <p role="status" className="card flex items-center gap-3 border-accent p-4 font-semibold">
            <CircleCheck aria-hidden className="shrink-0 text-accent" />
            Entrenamiento finalizado y guardado.
          </p>
        )
      )}

      {!cancelled && (
        <>
          <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {stats.map(([label, value]) => (
              <div key={label} className="card flex flex-col-reverse p-4">
                <dt className="text-sm text-muted">{label}</dt>
                <dd className="text-3xl font-black tracking-tight tabular-nums">{value}</dd>
              </div>
            ))}
          </dl>

          <section aria-labelledby="records" className="card flex flex-col gap-2 p-4">
            <h2 id="records" className="flex items-center gap-2 text-lg font-bold">
              <Trophy aria-hidden size={20} className="text-accent" />
              Récords de este entrenamiento
            </h2>
            {records.length === 0 ? (
              <p className="text-sm text-muted">
                Esta vez no hay récords nuevos. La primera vez que haces un ejercicio solo fija la
                marca de partida.
              </p>
            ) : (
              <ul className="flex flex-col gap-1">
                {records.map(({ exercise, record }, index) => (
                  <li key={index}>
                    <strong>{exercise.name}</strong>: {describeSet(record, exercise.loadType)}{" "}
                    <span className="text-sm text-muted">
                      (
                      {record.kind === "reps"
                        ? "más repeticiones con ese peso"
                        : exercise.loadType === "assisted"
                          ? "menos ayuda"
                          : "más peso"}
                      )
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}

      {exercises
        .filter((e) => done.some((s) => s.exerciseRowId === e.id))
        .map((exercise) => (
          <section key={exercise.id} className="card flex flex-col gap-1 p-4">
            <h2 className="font-bold">
              <Link
                href={`/ejercicios/${exercise.exerciseId}/evolucion`}
                className="underline decoration-accent underline-offset-4"
              >
                {exercise.name}
              </Link>
            </h2>
            <ol className="flex flex-col">
              {done
                .filter((s) => s.exerciseRowId === exercise.id)
                .sort((a, b) => Number(b.warmup) - Number(a.warmup) || a.position - b.position)
                .map((set) => (
                  <li key={set.id} className="tabular-nums">
                    {describeSet({ weight: set.weight, reps: set.reps! }, exercise.loadType)}
                    <span className="text-sm text-muted">
                      {set.warmup && " · calentamiento"}
                      {set.rir !== null && ` · RIR ${formatNumber(set.rir)}`}
                      {set.rpe !== null && ` · RPE ${formatNumber(set.rpe)}`}
                    </span>
                  </li>
                ))}
            </ol>
            {exercise.notes && (
              <p className="text-sm whitespace-pre-line text-muted">Nota: {exercise.notes}</p>
            )}
          </section>
        ))}

      {session.notes && (
        <section className="card flex flex-col gap-1 p-4">
          <h2 className="font-bold">Notas</h2>
          <p className="whitespace-pre-line">{session.notes}</p>
        </section>
      )}

      {!cancelled && (
        <>
          <Link href={`/entrenar/${session.id}?editar=1`} className="btn">
            Corregir datos
          </Link>
          <Link href={`/historial/exportar?sesion=${session.id}`} className="btn">
            Exportar este entrenamiento
          </Link>
        </>
      )}
      <details className="card p-3">
        <summary className="flex min-h-10 cursor-pointer items-center text-sm text-muted">
          Eliminar este entrenamiento
        </summary>
        <form action={deleteWorkout} className="flex flex-col gap-2 pt-2">
          <input type="hidden" name="session_id" value={session.id} />
          <p className="text-sm">
            Se borrará para siempre y los récords se recalcularán sin él.
          </p>
          <ActionButton className="btn text-danger">Eliminar definitivamente</ActionButton>
        </form>
      </details>
    </div>
  );
}
