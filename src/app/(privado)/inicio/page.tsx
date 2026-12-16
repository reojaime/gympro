import { CalendarDays, ChevronRight, CirclePlay, Trophy, UserRound } from "lucide-react";
import Link from "next/link";
import { PageHeader } from "@/components/ui";
import { listRoutines } from "@/features/routines/data";
import { listRecords, listSessionsBetween } from "@/features/stats/data";
import { getOpenSession, listCompleted } from "@/features/workouts/data";
import { clock, describeSet, elapsedSeconds } from "@/features/workouts/records";
import { addDays, dayKey, startOfDay, weekStart } from "@/lib/dates";
import { getTimeZone } from "@/lib/time-zone";
import { must, userDb } from "@/lib/user-db";

export const metadata = { title: "Inicio" };

export default async function HomePage() {
  const { supabase, user } = await userDb();
  const timeZone = await getTimeZone();
  const today = dayKey(new Date(), timeZone);
  const monday = weekStart(today);
  const monthFirst = `${today.slice(0, 7)}-01`;
  const [profile, open, routines, [last], period, records] = await Promise.all([
    supabase.from("profiles").select("display_name").eq("id", user.id).single(),
    getOpenSession(),
    listRoutines(),
    listCompleted(1),
    // La semana puede empezar en el mes anterior.
    listSessionsBetween(
      startOfDay(monday < monthFirst ? monday : monthFirst, timeZone),
      startOfDay(addDays(today, 1), timeZone),
    ),
    listRecords({ limit: 3 }),
  ]);
  const name = must(profile)!.display_name;
  const active = routines.filter((routine) => !routine.is_archived);
  const days = period.map((session) => dayKey(session.startedAt, timeZone));
  const counts = [
    { label: "esta semana", value: days.filter((d) => d >= monday).length },
    { label: "este mes", value: days.filter((d) => d >= monthFirst).length },
  ];
  const date = new Intl.DateTimeFormat("es-ES", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone,
  });

  return (
    <>
      <div className="flex items-start justify-between gap-3">
        <PageHeader title={name ? `Hola, ${name}` : "Hola"}>
          {name ? undefined : (
            <Link href="/perfil" className="underline">
              Añade tu nombre en el perfil
            </Link>
          )}
        </PageHeader>
        <Link href="/perfil" aria-label="Perfil" className="btn w-12 shrink-0 px-0 md:hidden">
          <UserRound aria-hidden size={20} />
        </Link>
      </div>

      {/* Con un entrenamiento abierto ya está el aviso de arriba para continuarlo. */}
      {!open && (
        <Link href="/entrenar" className="btn btn-primary min-h-14 text-lg lg:max-w-sm">
          <CirclePlay aria-hidden size={22} />
          Entrenar
        </Link>
      )}

      <ul className="grid grid-cols-2 gap-3">
        {counts.map(({ label, value }) => (
          <li key={label}>
            <Link href="/historial/calendario" className="card flex h-full flex-col p-4 hover:border-accent-ink">
              <span className="text-4xl font-black tracking-tight tabular-nums">{value}</span>
              <span className="text-sm text-muted">
                {value === 1 ? "entrenamiento" : "entrenamientos"} {label}
              </span>
            </Link>
          </li>
        ))}
      </ul>

      <div className="grid items-start gap-5 lg:grid-cols-2">
        <section aria-labelledby="ultimo" className="flex flex-col gap-2">
          <h2 id="ultimo" className="text-lg font-bold">
            Último entrenamiento
          </h2>
          {last ? (
            <Link href={`/entrenar/${last.id}`} className="card flex items-center gap-3 p-4 hover:border-accent-ink">
              <span className="min-w-0 flex-1">
                <span className="block font-semibold break-words">{last.name}</span>
                <span className="block text-sm text-muted first-letter:uppercase">
                  {date.format(new Date(last.startedAt))} · {clock(elapsedSeconds(last, 0))}
                </span>
              </span>
              <ChevronRight aria-hidden className="shrink-0 text-muted" />
            </Link>
          ) : (
            <p className="card p-4 text-sm text-muted">Todavía no has terminado ninguno.</p>
          )}
          <div className="grid grid-cols-2 gap-2">
            <Link href="/historial" className="btn text-sm">
              <CalendarDays aria-hidden size={18} />
              Historial
            </Link>
            <Link href="/historial/records" className="btn text-sm">
              <Trophy aria-hidden size={18} />
              Récords y evolución
            </Link>
          </div>
        </section>

        <section aria-labelledby="ultimos-records" className="flex flex-col gap-2">
          <h2 id="ultimos-records" className="text-lg font-bold">
            Últimos récords
          </h2>
          {records.length === 0 ? (
            <p className="card p-4 text-sm text-muted">
              Aparecerán cuando superes una marca anterior.
            </p>
          ) : (
            <ul className="card divide-y divide-line">
              {records.map((record, index) => (
                <li key={index}>
                  <Link
                    href={`/ejercicios/${record.exerciseId}/evolucion`}
                    className="flex min-h-14 items-center gap-3 px-4 py-2"
                  >
                    <Trophy aria-hidden size={18} className="shrink-0 text-gold-ink" />
                    <span className="min-w-0 flex-1 break-words">{record.exerciseName}</span>
                    <strong className="shrink-0 tabular-nums">
                      {describeSet(record, record.loadType)}
                    </strong>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section aria-labelledby="tus-rutinas" className="flex flex-col gap-2">
          <h2 id="tus-rutinas" className="text-lg font-bold">
            Tus rutinas
          </h2>
          {active.length === 0 ? (
            <div className="card flex flex-col items-start gap-3 p-4">
              <p className="text-sm text-muted">Organiza tus días y elige los ejercicios.</p>
              <Link href="/rutinas" className="btn">
                Crear rutina
              </Link>
            </div>
          ) : (
            <ul className="card divide-y divide-line">
              {active.slice(0, 4).map((routine) => (
                <li key={routine.id}>
                  <Link href={`/rutinas/${routine.id}`} className="flex min-h-14 items-center gap-3 px-4 py-3">
                    <span className="min-w-0 flex-1 font-semibold break-words">{routine.name}</span>
                    <ChevronRight aria-hidden className="text-muted" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}
