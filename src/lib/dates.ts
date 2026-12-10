// Días y meses en la zona horaria de la persona. Un «día» es el texto AAAA-MM-DD.
export const DEFAULT_TIME_ZONE = "Europe/Madrid";

export function safeTimeZone(value: string | undefined) {
  if (!value) return DEFAULT_TIME_ZONE;
  try {
    new Intl.DateTimeFormat("es-ES", { timeZone: value });
    return value;
  } catch {
    return DEFAULT_TIME_ZONE;
  }
}

function parts(instant: Date, timeZone: string) {
  const map = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(instant)
      .map((part) => [part.type, part.value]),
  );
  return {
    day: `${map.year}-${map.month}-${map.day}`,
    time: `${map.hour}:${map.minute}`,
    seconds: `${map.hour}:${map.minute}:${map.second}`,
  };
}

export const dayKey = (instant: string | Date, timeZone: string) =>
  parts(new Date(instant), timeZone).day;

export const timeOfDay = (instant: string | Date, timeZone: string) =>
  parts(new Date(instant), timeZone).time;

const utc = (day: string) => new Date(`${day}T00:00:00Z`);
const toDay = (date: Date) => date.toISOString().slice(0, 10);

export function isDay(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = utc(value);
  return !Number.isNaN(date.getTime()) && toDay(date) === value;
}

export function isMonth(value: unknown): value is string {
  return typeof value === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(value);
}

export function addDays(day: string, amount: number) {
  const date = utc(day);
  date.setUTCDate(date.getUTCDate() + amount);
  return toDay(date);
}

export function addMonths(month: string, amount: number) {
  const date = utc(`${month}-01`);
  date.setUTCMonth(date.getUTCMonth() + amount);
  return toDay(date).slice(0, 7);
}

/** Instante en que empieza ese día en esa zona. */
export function startOfDay(day: string, timeZone: string) {
  const wanted = utc(day).getTime();
  const offset = (instant: number) => {
    const local = parts(new Date(instant), timeZone);
    return Date.parse(`${local.day}T${local.seconds}Z`) - instant;
  };
  // Se corrige dos veces: el desfase puede cambiar justo ese día.
  const guess = wanted - offset(wanted);
  return new Date(wanted - offset(guess));
}

/** El lunes de la semana de ese día. */
export function weekStart(day: string) {
  return addDays(day, -((utc(day).getUTCDay() + 6) % 7));
}

/** Semanas de lunes a domingo que cubren el mes. */
export function monthWeeks(month: string) {
  const weeks: string[][] = [];
  const end = `${addMonths(month, 1)}-01`;
  for (let monday = weekStart(`${month}-01`); monday < end; monday = addDays(monday, 7)) {
    weeks.push(Array.from({ length: 7 }, (_, i) => addDays(monday, i)));
  }
  return weeks;
}
