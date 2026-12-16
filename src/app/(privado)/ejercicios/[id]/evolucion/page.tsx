import { Download, Trophy } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { EmptyState, PageHeader } from "@/components/ui";
import { LOAD_TYPES, MUSCLES, type LoadType } from "@/features/exercises/catalog";
import {
  getExerciseInfo,
  listExerciseSessions,
  listMarks,
  listRecords,
} from "@/features/stats/data";
import { previousText, supportsOneRm } from "@/features/stats/evolution";
import { EvolutionChart } from "@/features/stats/evolution-chart";
import { param, type SearchParams } from "@/features/stats/filters";
import { SetList } from "@/features/stats/set-list";
import { describeSet, formatNumber, headlineRecords, recordReason } from "@/features/workouts/records";
import { getTimeZone } from "@/lib/time-zone";

const STEP = 10;

export const metadata = { title: "Evolución del ejercicio" };

export default async function ExerciseEvolutionPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<SearchParams>;
}) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const info = await getExerciseInfo(id);
  if (!info) notFound();
  const [allSessions, allMarks, allRecords, timeZone] = await Promise.all([
    listExerciseSessions(id),
    listMarks(id),
    listRecords({ exercise: id }),
    getTimeZone(),
  ]);

  // Registros con distinto tipo de carga nunca se mezclan: se ve uno cada vez.
  const loadTypes = [...new Set(allSessions.map((s) => s.loadType))];
  const asked = param(query, "carga") as LoadType;
  const loadType = loadTypes.includes(asked)
    ? asked
    : loadTypes.includes(info.load_type)
      ? info.load_type
      : (loadTypes[0] ?? info.load_type);
  const sessions = allSessions.filter((s) => s.loadType === loadType);
  const marks = allMarks
    .filter((m) => m.load_type === loadType)
    .sort((a, b) => b.weight - a.weight)
    .map((m) => ({ weight: m.weight, reps: m.reps, at: m.achieved_at, sessionId: m.session_id }));
  const records = allRecords.filter((r) => r.loadType === loadType);
  const shown = Math.max(STEP, Math.min(Number(param(query, "ver")) || STEP, sessions.length));

  const date = new Intl.DateTimeFormat("es-ES", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone,
  });
  const day = (at: string) => date.format(new Date(at));
  const weightName = (weight: number) =>
    loadType === "bodyweight"
      ? weight > 0
        ? `+${formatNumber(weight)} kg`
        : "Sin lastre"
      : `${formatNumber(weight)} kg`;
  const facts = sessions.length
    ? [
        ["Primera vez", day(sessions[sessions.length - 1].at)],
        ["Última vez", day(sessions[0].at)],
        ["Sesiones", String(sessions.length)],
      ]
    : [];

  return (
    <>
      <PageHeader title={info.name} back={{ href: "/historial/records", label: "Récords" }}>
        {MUSCLES[info.primary_muscle]} · {LOAD_TYPES[loadType]}
        {info.is_archived ? " · archivado" : ""}
      </PageHeader>

      {loadTypes.length > 1 && (
        <nav aria-label="Tipo de carga" className="flex flex-wrap gap-2">
          {loadTypes.map((type) => (
            <Link
              key={type}
              href={`/ejercicios/${id}/evolucion?carga=${type}`}
              aria-current={type === loadType ? "page" : undefined}
              className="btn text-sm aria-[current=page]:border-accent-ink aria-[current=page]:text-accent-ink"
            >
              {LOAD_TYPES[type]}
            </Link>
          ))}
        </nav>
      )}

      {sessions.length === 0 ? (
        <EmptyState title="Aún no has hecho este ejercicio">
          Cuando termines un entrenamiento con series marcadas, verás aquí tu evolución.{" "}
          <Link href="/entrenar" className="underline">
            Entrenar
          </Link>
        </EmptyState>
      ) : (
        <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_22rem]">
          <div className="flex min-w-0 flex-col gap-5">
            <dl className="grid grid-cols-3 gap-2">
              {facts.map(([label, value]) => (
                <div key={label} className="card flex flex-col-reverse justify-end p-3">
                  <dt className="text-sm text-muted">{label}</dt>
                  <dd className="font-black tabular-nums sm:text-xl">{value}</dd>
                </div>
              ))}
            </dl>

            <section aria-labelledby="evolucion" className="card flex flex-col gap-3 p-3 sm:p-4">
              <h2 id="evolucion" className="text-lg font-bold">
                Evolución
              </h2>
              <EvolutionChart
                key={loadType}
                sessions={sessions.map((s) => ({
                  sessionId: s.sessionId,
                  at: s.at,
                  sets: s.sets.map(({ weight, reps, warmup }) => ({ weight, reps, warmup })),
                }))}
                loadType={loadType}
                oneRm={supportsOneRm(loadType, info.equipment)}
                timeZone={timeZone}
                now={new Date().toISOString()}
              />
            </section>
          </div>

          <div className="flex min-w-0 flex-col gap-5">
            <section aria-labelledby="marcas" className="card flex flex-col gap-3 p-4">
              <h2 id="marcas" className="flex items-center gap-2 text-lg font-bold">
                <Trophy aria-hidden size={20} className="text-gold-ink" />
                Tus marcas
              </h2>
              {marks.length === 0 ? (
                <p className="text-sm text-muted">Solo hay calentamientos: no cuentan como marca.</p>
              ) : (
                <>
                  {headlineRecords(marks, loadType).map(({ label, mark }) => (
                    <p key={label}>
                      <span className="block text-sm text-muted">{label}</span>
                      <strong className="text-2xl tabular-nums">{describeSet(mark, loadType)}</strong>
                      <Link href={`/entrenar/${mark.sessionId}`} className="flex min-h-11 items-center text-sm underline">
                        {day(mark.at)}
                      </Link>
                    </p>
                  ))}
                  <table className="w-full text-left text-sm tabular-nums">
                    <caption className="pb-1 text-left font-bold">
                      Récord de repeticiones con cada peso
                    </caption>
                    <thead className="text-muted">
                      <tr>
                        <th scope="col" className="py-1 font-semibold">
                          {loadType === "assisted" ? "Ayuda" : loadType === "bodyweight" ? "Lastre" : "Peso"}
                        </th>
                        <th scope="col" className="py-1 font-semibold">Reps</th>
                        <th scope="col" className="py-1 font-semibold">Fecha</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(loadType === "assisted" ? [...marks].reverse() : marks).map((mark) => (
                        <tr key={mark.weight} className="border-t border-line">
                          <td className="py-2 pr-2">{weightName(mark.weight)}</td>
                          <td className="py-2 pr-2 font-bold">{mark.reps}</td>
                          <td className="py-2">
                            <Link href={`/entrenar/${mark.sessionId}`} className="inline-block py-1 underline">
                              {day(mark.at)}
                            </Link>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </>
              )}
            </section>

            {records.length > 0 && (
              <section aria-labelledby="mejoras" className="card flex flex-col gap-2 p-4">
                <h2 id="mejoras" className="text-lg font-bold">
                  Cómo has ido mejorando
                </h2>
                <ul className="flex max-h-80 flex-col divide-y divide-line overflow-y-auto">
                  {records.map((record, index) => (
                    <li key={index}>
                      <Link href={`/entrenar/${record.sessionId}`} className="block py-2">
                        <strong className="tabular-nums">{describeSet(record, loadType)}</strong>
                        <span className="block text-sm text-muted">
                          {[day(record.at), recordReason(record.kind, loadType), previousText(record)]
                            .filter(Boolean)
                            .join(" · ")}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            <Link href={`/historial/exportar?ejercicio=${id}`} className="btn">
              <Download aria-hidden size={18} />
              Exportar este ejercicio
            </Link>
          </div>

          <section aria-labelledby="series" className="flex min-w-0 flex-col gap-3 lg:col-start-1">
            <h2 id="series" className="text-lg font-bold">
              Todas las series
            </h2>
            <ul className="flex flex-col gap-3">
              {sessions.slice(0, shown).map((session) => (
                <li key={session.sessionId} className="card flex flex-col gap-1 p-4">
                  <Link href={`/entrenar/${session.sessionId}`} className="block py-1 underline decoration-accent-ink underline-offset-4">
                    <strong>{day(session.at)}</strong> · {session.sessionName}
                  </Link>
                  <SetList sets={session.sets} loadType={loadType} />
                  {session.notes.map((note, index) => (
                    <p key={index} className="text-sm whitespace-pre-line text-muted">
                      Nota: {note}
                    </p>
                  ))}
                  {session.sessionNotes && (
                    <p className="text-sm whitespace-pre-line text-muted">
                      Ese día: {session.sessionNotes}
                    </p>
                  )}
                </li>
              ))}
            </ul>
            {shown < sessions.length && (
              <Link
                href={`/ejercicios/${id}/evolucion?carga=${loadType}&ver=${shown + STEP}`}
                scroll={false}
                className="btn"
              >
                Ver más antiguos ({sessions.length - shown})
              </Link>
            )}
          </section>
        </div>
      )}
    </>
  );
}
