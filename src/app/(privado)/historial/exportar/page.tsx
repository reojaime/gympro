import { Download } from "lucide-react";
import { PageHeader } from "@/components/ui";
import { listMarks } from "@/features/stats/data";
import { isId, param, type SearchParams } from "@/features/stats/filters";
import { listCompleted } from "@/features/workouts/data";
import { getTimeZone } from "@/lib/time-zone";

export const metadata = { title: "Exportar mis datos" };

export default async function ExportPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const params = await searchParams;
  const [marks, sessions, timeZone] = await Promise.all([
    listMarks(),
    listCompleted(100),
    getTimeZone(),
  ]);
  const exercises = [...new Map(marks.map((m) => [m.exercise, m.exercise_name]))].sort((a, b) =>
    a[1].localeCompare(b[1], "es"),
  );
  const exercise = param(params, "ejercicio");
  const session = param(params, "sesion");
  const date = new Intl.DateTimeFormat("es-ES", { dateStyle: "medium", timeZone });

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-4">
      <PageHeader title="Exportar mis datos" back={{ href: "/historial", label: "Historial" }}>
        Descarga un archivo y compártelo tú con Gemini, ChatGPT, Claude o quien quieras.
      </PageHeader>

      <form action="/historial/exportar/descargar" className="card flex flex-col gap-3 p-4">
        <p className="text-sm text-muted">Deja todo como está para exportar el historial completo.</p>
        <label className="flex flex-col gap-1 text-sm font-semibold">
          Ejercicio
          <select name="ejercicio" defaultValue={exercise} className="input font-normal">
            <option value="">Todos</option>
            {/* Llegar desde un ejercicio que solo tiene calentamientos no debe exportarlo todo. */}
            {isId(exercise) && !exercises.some(([id]) => id === exercise) && (
              <option value={exercise}>El ejercicio elegido</option>
            )}
            {exercises.map(([id, name]) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm font-semibold">
          Entrenamiento
          <select name="sesion" defaultValue={session} className="input font-normal">
            <option value="">Todos</option>
            {isId(session) && !sessions.some((s) => s.id === session) && (
              <option value={session}>El entrenamiento elegido</option>
            )}
            {sessions.map((s) => (
              <option key={s.id} value={s.id}>
                {date.format(new Date(s.startedAt))} · {s.name}
              </option>
            ))}
          </select>
        </label>
        <div className="grid grid-cols-1 gap-3 min-[380px]:grid-cols-2">
          <label className="flex flex-col gap-1 text-sm font-semibold">
            Desde
            <input type="date" name="desde" className="input font-normal" />
          </label>
          <label className="flex flex-col gap-1 text-sm font-semibold">
            Hasta
            <input type="date" name="hasta" className="input font-normal" />
          </label>
        </div>
        <label className="flex min-h-11 items-center gap-3">
          <input type="checkbox" name="sin_notas" value="1" className="size-5 accent-accent-ink" />
          No incluir mis notas personales
        </label>
        <button type="submit" name="formato" value="csv" className="btn btn-primary">
          <Download aria-hidden size={18} />
          Descargar CSV (Excel)
        </button>
        <button type="submit" name="formato" value="json" className="btn">
          <Download aria-hidden size={18} />
          Descargar JSON (para una IA)
        </button>
      </form>

      <p className="text-sm text-muted">
        El archivo lleva fechas, ejercicios, series, pesos, repeticiones, RIR/RPE y, si no las
        quitas, tus notas. No lleva tu correo ni datos de tu cuenta. GYMPRO no lo envía a ningún
        sitio.
      </p>
    </div>
  );
}
