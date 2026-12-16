import { Trophy } from "lucide-react";
import Link from "next/link";
import { EmptyState } from "@/components/ui";
import { listMarks, listRecords } from "@/features/stats/data";
import { previousText } from "@/features/stats/evolution";
import { HistoryHeader } from "@/features/stats/history-header";
import { RecordBrowser, type ExerciseRecords } from "@/features/stats/record-browser";
import { describeSet, headlineRecords, recordReason } from "@/features/workouts/records";
import { getTimeZone } from "@/lib/time-zone";

const LOAD_NOTES = { external: "con peso", bodyweight: "peso corporal", assisted: "asistido" };

export const metadata = { title: "Récords" };

export default async function RecordsPage() {
  const [recent, marks, timeZone] = await Promise.all([
    listRecords({ limit: 5 }),
    listMarks(),
    getTimeZone(),
  ]);
  const date = new Intl.DateTimeFormat("es-ES", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone,
  });
  const day = (at: string) => date.format(new Date(at));

  const groups = Map.groupBy(marks, (m) => `${m.exercise} ${m.load_type}`);
  const exercises: ExerciseRecords[] = [...groups]
    .map(([key, list]) => {
      const { exercise, exercise_name, primary_muscle, load_type } = list[0];
      const bests = list.map((m) => ({
        weight: m.weight,
        reps: m.reps,
        at: m.achieved_at,
        sessionId: m.session_id,
      }));
      const repeated = marks.some((m) => m.exercise === exercise && m.load_type !== load_type);
      return {
        key,
        exerciseId: exercise,
        name: exercise_name,
        muscle: primary_muscle,
        load: repeated ? LOAD_NOTES[load_type] : "",
        href: `/ejercicios/${exercise}/evolucion?carga=${load_type}`,
        records: headlineRecords(bests, load_type).map(({ label, mark }) => ({
          label,
          text: describeSet(mark, load_type),
          date: day(mark.at),
          sessionId: mark.sessionId,
        })),
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name, "es"));

  return (
    <>
      <HistoryHeader current="records" />

      {exercises.length === 0 ? (
        <EmptyState title="Sin récords todavía">
          La primera vez que terminas un ejercicio queda como marca de partida.{" "}
          <Link href="/entrenar" className="underline">
            Entrenar
          </Link>
        </EmptyState>
      ) : (
        <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_20rem]">
          <section aria-labelledby="recientes" className="flex flex-col gap-3 lg:col-start-2 lg:row-start-1">
            <h2 id="recientes" className="text-lg font-bold">
              Récords recientes
            </h2>
            {recent.length === 0 ? (
              <p className="card p-4 text-sm text-muted">
                Aún no has superado ninguna marca de partida.
              </p>
            ) : (
              <ul className="card divide-y divide-line">
                {recent.map((record, index) => (
                  <li key={index}>
                    <Link href={`/entrenar/${record.sessionId}`} className="flex items-start gap-3 px-4 py-3">
                      <Trophy aria-hidden size={18} className="mt-0.5 shrink-0 text-gold-ink" />
                      <span className="min-w-0">
                        <span className="block font-semibold break-words">{record.exerciseName}</span>
                        <strong className="tabular-nums">{describeSet(record, record.loadType)}</strong>
                        <span className="block text-sm text-muted">
                          {[day(record.at), recordReason(record.kind, record.loadType), previousText(record)]
                            .filter(Boolean)
                            .join(" · ")}
                        </span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section aria-labelledby="por-ejercicio" className="flex min-w-0 flex-col gap-3 lg:col-start-1 lg:row-start-1">
            <h2 id="por-ejercicio" className="text-lg font-bold">
              Por ejercicio
            </h2>
            <RecordBrowser exercises={exercises} />
          </section>
        </div>
      )}
    </>
  );
}
