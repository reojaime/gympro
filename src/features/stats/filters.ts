// Filtros del historial tal como llegan en la dirección de la página.
import { addDays, isDay, startOfDay } from "@/lib/dates";

export type HistoryFilters = {
  search: string;
  exercise: string;
  /** Identificador de rutina, «libre» o vacío (todas). */
  routine: string;
  from: string;
  to: string;
  page: number;
};

export type SearchParams = Record<string, string | string[] | undefined>;

const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const param = (params: SearchParams, key: string) => {
  const value = params[key];
  return typeof value === "string" ? value.trim() : "";
};

export const isId = (value: string) => ID.test(value);

export function parseFilters(params: SearchParams): HistoryFilters {
  const day = (key: string) => (isDay(param(params, key)) ? param(params, key) : "");
  let from = day("desde");
  let to = day("hasta");
  if (from && to && from > to) [from, to] = [to, from];
  const routine = param(params, "rutina");
  const exercise = param(params, "ejercicio");
  const page = Number(param(params, "pagina"));
  return {
    search: param(params, "q").slice(0, 80),
    exercise: isId(exercise) ? exercise : "",
    routine: routine === "libre" || isId(routine) ? routine : "",
    from,
    to,
    page: Number.isInteger(page) && page > 0 ? page : 1,
  };
}

/**
 * En el historial un filtro mal escrito se ignora; al exportar no, porque se
 * descargaría de más. Vacío es válido: significa sin filtro.
 */
export function wrongExportFilter(params: SearchParams) {
  const wrong = (key: string, valid: (value: string) => boolean) =>
    param(params, key) !== "" && !valid(param(params, key));
  return (
    wrong("desde", isDay) ||
    wrong("hasta", isDay) ||
    wrong("ejercicio", isId) ||
    wrong("sesion", isId)
  );
}

/** De días locales a instantes: desde el inicio del primero hasta el final del último. */
export function instantRange({ from, to }: { from: string; to: string }, timeZone: string) {
  return {
    after: from ? startOfDay(from, timeZone).toISOString() : null,
    before: to ? startOfDay(addDays(to, 1), timeZone).toISOString() : null,
  };
}

export function historyHref(filters: HistoryFilters, page: number) {
  const query = new URLSearchParams();
  const entries = [
    ["q", filters.search],
    ["ejercicio", filters.exercise],
    ["rutina", filters.routine],
    ["desde", filters.from],
    ["hasta", filters.to],
    ["pagina", page > 1 ? String(page) : ""],
  ];
  for (const [key, value] of entries) if (value) query.set(key, value);
  const text = query.toString();
  return text ? `/historial?${text}` : "/historial";
}
