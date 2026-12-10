// Entrenamientos repartidos por días y semanas, en la zona horaria de la persona.
import { dayKey, monthWeeks } from "@/lib/dates";

export function calendarMonth<T extends { startedAt: string }>(
  sessions: T[],
  month: string,
  timeZone: string,
) {
  const byDay = new Map<string, T[]>();
  for (const session of sessions) {
    const day = dayKey(session.startedAt, timeZone);
    byDay.set(day, [...(byDay.get(day) ?? []), session]);
  }
  const weeks = monthWeeks(month).map((days) => {
    const list = days.map((day) => ({
      day,
      inMonth: day.startsWith(month),
      sessions: byDay.get(day) ?? [],
    }));
    // La semana cuenta entera, aunque empiece o acabe en el mes de al lado.
    return { days: list, count: list.reduce((sum, d) => sum + d.sessions.length, 0) };
  });
  const own = weeks.flatMap((week) => week.days).filter((d) => d.inMonth);
  return {
    weeks,
    count: own.reduce((sum, d) => sum + d.sessions.length, 0),
    daysTrained: own.filter((d) => d.sessions.length > 0).length,
  };
}
