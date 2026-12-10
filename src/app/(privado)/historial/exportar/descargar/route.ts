import { listAllWorkouts } from "@/features/stats/data";
import { toCsv, toJson } from "@/features/stats/export";
import { instantRange, param, parseFilters, wrongExportFilter } from "@/features/stats/filters";
import { dayKey } from "@/lib/dates";
import { getTimeZone } from "@/lib/time-zone";

/**
 * Descarga de los datos propios. La consulta se hace con la sesión de quien la
 * pide, así que la base de datos solo devuelve sus filas.
 */
export async function GET(request: Request) {
  const params = Object.fromEntries(new URL(request.url).searchParams);
  // Un filtro mal escrito no debe acabar exportando de más.
  if (wrongExportFilter(params)) return new Response("Filtro no válido.", { status: 400 });
  const filters = parseFilters(params);
  const session = param(params, "sesion");

  const timeZone = await getTimeZone();
  const found = await listAllWorkouts({
    exercise: filters.exercise,
    session,
    ...instantRange(filters, timeZone),
  });
  const workouts = found.reverse().map((workout) =>
    filters.exercise
      ? { ...workout, exercises: workout.exercises.filter((e) => e.exerciseId === filters.exercise) }
      : workout,
  );
  const options = { timeZone, notes: param(params, "sin_notas") !== "1" };
  const csv = param(params, "formato") === "csv";
  const file = `gympro-historial-${dayKey(new Date(), timeZone)}.${csv ? "csv" : "json"}`;

  return new Response(csv ? toCsv(workouts, options) : toJson(workouts, options), {
    headers: {
      "Content-Type": `${csv ? "text/csv" : "application/json"}; charset=utf-8`,
      "Content-Disposition": `attachment; filename="${file}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
