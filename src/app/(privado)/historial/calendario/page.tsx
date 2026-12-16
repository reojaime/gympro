import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { calendarMonth } from "@/features/stats/calendar";
import { listSessionsBetween } from "@/features/stats/data";
import { param, type SearchParams } from "@/features/stats/filters";
import { HistoryHeader } from "@/features/stats/history-header";
import { clock } from "@/features/workouts/records";
import { addDays, addMonths, dayKey, isDay, isMonth, monthWeeks, startOfDay } from "@/lib/dates";
import { getTimeZone } from "@/lib/time-zone";

const WEEKDAYS = [
  ["L", "Lunes"],
  ["M", "Martes"],
  ["X", "Miércoles"],
  ["J", "Jueves"],
  ["V", "Viernes"],
  ["S", "Sábado"],
  ["D", "Domingo"],
];

/** Un día suelto (AAAA-MM-DD) se escribe en UTC para que no cambie de fecha. */
const format = (day: string, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("es-ES", { ...options, timeZone: "UTC" }).format(
    new Date(`${day}T12:00:00Z`),
  );

const trainings = (count: number) => `${count} ${count === 1 ? "entrenamiento" : "entrenamientos"}`;

export const metadata = { title: "Calendario" };

export default async function CalendarPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const params = await searchParams;
  const timeZone = await getTimeZone();
  const today = dayKey(new Date(), timeZone);
  const asked = param(params, "mes");
  const month = isMonth(asked) ? asked : today.slice(0, 7);
  const grid = monthWeeks(month);
  const sessions = await listSessionsBetween(
    startOfDay(grid[0][0], timeZone),
    startOfDay(addDays(grid[grid.length - 1][6], 1), timeZone),
  );
  const { weeks, count, daysTrained } = calendarMonth(sessions, month, timeZone);

  const askedDay = param(params, "dia");
  const selected = isDay(askedDay) && askedDay.startsWith(month) ? askedDay : "";
  const listed = weeks
    .flatMap((week) => week.days)
    .filter((d) => (selected ? d.day === selected : d.inMonth) && d.sessions.length > 0)
    .reverse();

  const title = format(`${month}-01`, { month: "long", year: "numeric" });
  const monthHref = (value: string) => `/historial/calendario?mes=${value}`;
  const hasNext = month < today.slice(0, 7);
  const time = new Intl.DateTimeFormat("es-ES", { hour: "2-digit", minute: "2-digit", timeZone });

  return (
    <>
      <HistoryHeader current="calendario" />

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <section aria-labelledby="mes" className="card flex flex-col gap-3 p-3 sm:p-4">
          <div className="flex items-center justify-between gap-2">
            <Link href={monthHref(addMonths(month, -1))} aria-label="Mes anterior" className="btn w-12 px-0">
              <ChevronLeft aria-hidden size={20} />
            </Link>
            <h2 id="mes" className="text-center font-bold first-letter:uppercase sm:text-lg">
              {title}
            </h2>
            {hasNext ? (
              <Link href={monthHref(addMonths(month, 1))} aria-label="Mes siguiente" className="btn w-12 px-0">
                <ChevronRight aria-hidden size={20} />
              </Link>
            ) : (
              <span className="w-12" />
            )}
          </div>
          <p role="status" className="text-center text-sm text-muted">
            {count === 0
              ? "Ningún entrenamiento este mes."
              : `${trainings(count)} en ${daysTrained} ${daysTrained === 1 ? "día" : "días"}.`}
          </p>

          <table className="w-full table-fixed border-collapse text-center tabular-nums">
            <caption className="sr-only">
              Días entrenados en {title} y entrenamientos de cada semana
            </caption>
            <thead>
              <tr className="text-sm text-muted">
                {WEEKDAYS.map(([short, long]) => (
                  <th key={long} scope="col" abbr={long} className="py-1 font-semibold">
                    {short}
                  </th>
                ))}
                <th scope="col" className="border-l border-line py-1 font-semibold">
                  <abbr title="Entrenamientos de la semana" className="no-underline">
                    Sem.
                  </abbr>
                </th>
              </tr>
            </thead>
            <tbody>
              {weeks.map((week) => (
                <tr key={week.days[0].day}>
                  {week.days.map(({ day, inMonth, sessions: trained }) => (
                    <td key={day} className="py-0.5">
                      {!inMonth ? (
                        <span aria-hidden className="text-xs text-muted">
                          {Number(day.slice(8))}
                        </span>
                      ) : trained.length > 0 ? (
                        <Link
                          href={`${monthHref(month)}&dia=${day}`}
                          scroll={false}
                          aria-current={day === selected ? "date" : undefined}
                          aria-label={`${format(day, { day: "numeric", month: "long" })}: ${trainings(trained.length)}`}
                          className="relative mx-auto flex aspect-square w-full max-w-11 items-center justify-center rounded-full bg-accent font-bold text-accent-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-text aria-[current=date]:ring-2 aria-[current=date]:ring-text"
                        >
                          {Number(day.slice(8))}
                          {trained.length > 1 && (
                            <span className="absolute -top-1 -right-0.5 rounded-full border border-accent-ink bg-surface px-1 text-xs leading-4 text-text">
                              {trained.length}
                            </span>
                          )}
                        </Link>
                      ) : (
                        <span
                          className={`mx-auto flex aspect-square w-full max-w-11 items-center justify-center rounded-full ${
                            day === today ? "border border-accent-ink font-bold" : "text-muted"
                          }`}
                        >
                          {Number(day.slice(8))}
                        </span>
                      )}
                    </td>
                  ))}
                  <td className="border-l border-line font-bold">
                    {week.days[0].day > today ? "" : week.count}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <section aria-labelledby="del-dia" className="flex flex-col gap-3">
          <h2 id="del-dia" className="text-lg font-bold first-letter:uppercase">
            {selected ? format(selected, { weekday: "long", day: "numeric", month: "long" }) : "Este mes"}
          </h2>
          {listed.length === 0 ? (
            <p className="card p-4 text-sm text-muted">No hay entrenamientos que mostrar.</p>
          ) : (
            <ul className="card divide-y divide-line">
              {listed.flatMap(({ day, sessions: trained }) =>
                trained.map((session) => (
                  <li key={session.id}>
                    <Link
                      href={`/entrenar/${session.id}`}
                      className="flex min-h-14 items-center gap-3 px-4 py-3"
                    >
                      <span className="min-w-0 flex-1">
                        <span className="block font-semibold break-words">{session.name}</span>
                        <span className="text-sm text-muted">
                          {format(day, { weekday: "short", day: "numeric", month: "short" })} ·{" "}
                          {time.format(new Date(session.startedAt))} · {clock(session.durationSeconds)}
                        </span>
                      </span>
                      <ChevronRight aria-hidden className="shrink-0 text-muted" />
                    </Link>
                  </li>
                )),
              )}
            </ul>
          )}
          {selected && (
            <Link href={monthHref(month)} scroll={false} className="btn">
              Ver el mes entero
            </Link>
          )}
        </section>
      </div>
    </>
  );
}
