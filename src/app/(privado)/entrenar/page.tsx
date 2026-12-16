import { ChevronDown, ChevronRight, Play } from "lucide-react";
import Link from "next/link";
import { randomUUID } from "node:crypto";
import { ActionButton, EmptyState, PageHeader } from "@/components/ui";
import { startWorkout } from "@/features/workouts/actions";
import { getOpenSession, listCompleted, listStartOptions } from "@/features/workouts/data";
import { PendingList } from "@/features/workouts/pending";
import { clock, elapsedSeconds } from "@/features/workouts/records";
import { getTimeZone } from "@/lib/time-zone";
import { userDb } from "@/lib/user-db";
import { OwnerField } from "@/features/auth/account-guard";

const ERRORS: Record<string, string> = {
  abierto: "Ya tienes un entrenamiento abierto. Continúalo o ciérralo antes de empezar otro.",
  vacio: "Ese día no tiene ejercicios. Añade alguno a la rutina antes de empezar.",
};

export const metadata = { title: "Entrenar" };

export default async function TrainPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { user } = await userDb();
  const [{ error }, open, routines, recent, timeZone] = await Promise.all([
    searchParams,
    getOpenSession(),
    listStartOptions(),
    listCompleted(5),
    getTimeZone(),
  ]);
  const when = new Intl.DateTimeFormat("es-ES", {
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    timeZone,
  });

  return (
    <>
      <PageHeader title="Entrenar" />
      <PendingList userId={user.id} />
      {error && ERRORS[error] && (
        <p role="alert" className="card border-danger p-4">
          {ERRORS[error]}
        </p>
      )}

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <section aria-labelledby="empezar" className="flex flex-col gap-3">
          <h2 id="empezar" className="text-xl font-bold">
            {open ? "Entrenamiento abierto" : "Empezar"}
          </h2>
          {open ? (
            <div className="card flex flex-col gap-3 border-accent-ink p-5">
              <p className="text-sm font-semibold text-accent-ink">
                {open.status === "paused" ? "En pausa" : "En curso"}
              </p>
              <p className="text-2xl font-black tracking-tight break-words">{open.name}</p>
              <p className="text-sm text-muted">Empezado el {when.format(new Date(open.startedAt))}</p>
              <Link href={`/entrenar/${open.id}`} className="btn btn-primary">
                <Play aria-hidden size={18} />
                Continuar
              </Link>
            </div>
          ) : (
            <>
              {routines.length === 0 && (
                <EmptyState title="Aún no tienes rutinas">
                  <Link href="/rutinas" className="underline">
                    Crea una rutina
                  </Link>{" "}
                  o empieza un entrenamiento libre.
                </EmptyState>
              )}
              {routines.map((routine) => (
                <div key={routine.id} className="card flex flex-col p-4">
                  <h3 className="text-lg font-bold break-words">{routine.name}</h3>
                  {routine.days.map((day) => (
                    <details key={day.id} className="group border-t border-line">
                      <summary className="flex min-h-14 cursor-pointer list-none items-center gap-2 py-2">
                        <span className="min-w-0 flex-1 font-semibold break-words">{day.name}</span>
                        <span className="text-sm text-muted">
                          {day.exercises.length}{" "}
                          {day.exercises.length === 1 ? "ejercicio" : "ejercicios"}
                        </span>
                        <ChevronDown aria-hidden size={18} className="group-open:rotate-180" />
                      </summary>
                      {day.exercises.length === 0 ? (
                        <p className="pb-3 text-sm text-muted">
                          Este día está vacío.{" "}
                          <Link href={`/rutinas/${routine.id}`} className="underline">
                            Añade ejercicios
                          </Link>{" "}
                          para poder empezarlo.
                        </p>
                      ) : (
                        <div className="flex flex-col gap-3 pb-3">
                          <ol className="flex flex-col gap-1 text-sm">
                            {day.exercises.map((exercise) => (
                              <li key={exercise.id} className="flex justify-between gap-3">
                                <span>{exercise.name}</span>
                                <span className="shrink-0 text-muted">{exercise.target}</span>
                              </li>
                            ))}
                          </ol>
                          <form action={startWorkout} className="flex flex-col">
                            <OwnerField />
                            <input type="hidden" name="session_id" value={randomUUID()} />
                            <input type="hidden" name="day_id" value={day.id} />
                            <ActionButton className="btn btn-primary">
                              Empezar {day.name}
                            </ActionButton>
                          </form>
                        </div>
                      )}
                    </details>
                  ))}
                </div>
              ))}
              <form action={startWorkout} className="flex flex-col">
                <OwnerField />
                <input type="hidden" name="session_id" value={randomUUID()} />
                <ActionButton>Entrenamiento libre (sin rutina)</ActionButton>
              </form>
            </>
          )}
        </section>

        <section aria-labelledby="historial" className="flex flex-col gap-3">
          <h2 id="historial" className="text-xl font-bold">
            Últimos entrenamientos
          </h2>
          {recent.length === 0 ? (
            <EmptyState title="Sin entrenamientos todavía">
              Aquí aparecerán los que termines.
            </EmptyState>
          ) : (
            <ul className="card divide-y divide-line">
              {recent.map((session) => (
                <li key={session.id}>
                  <Link
                    href={`/entrenar/${session.id}`}
                    className="flex min-h-14 items-center gap-3 px-4 py-3"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold break-words">{session.name}</span>
                      <span className="text-sm text-muted">
                        {when.format(new Date(session.startedAt))} ·{" "}
                        {clock(elapsedSeconds(session, 0))}
                      </span>
                    </span>
                    <ChevronRight aria-hidden className="shrink-0 text-muted" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
          {recent.length > 0 && (
            <Link href="/historial" className="btn">
              Ver todo el historial
            </Link>
          )}
        </section>
      </div>
    </>
  );
}
