// Exportación de los datos propios en CSV y JSON, pensada para leerla una persona
// o una IA. No incluye identificadores ni datos de la cuenta.
import { MUSCLES, type LoadType, type Muscle } from "@/features/exercises/catalog";
import { dayKey, timeOfDay } from "@/lib/dates";

export type ExportWorkout = {
  startedAt: string;
  name: string;
  durationSeconds: number;
  notes: string;
  exercises: {
    name: string;
    loadType: LoadType;
    muscle: Muscle;
    notes: string;
    sets: {
      weight: number | null;
      reps: number;
      rir: number | null;
      rpe: number | null;
      warmup: boolean;
    }[];
  }[];
};

type Options = { timeZone: string; notes: boolean };

const LOAD_NAMES: Record<LoadType, string> = {
  external: "peso levantado",
  bodyweight: "peso corporal (el peso es lastre añadido)",
  assisted: "asistido (el peso es la ayuda: menos es mejor)",
};

/** Una celda de CSV. Lo que empieza como una fórmula se neutraliza. */
function cell(value: string | number | null) {
  if (value === null) return "";
  let text = String(value);
  if (typeof value === "string" && /^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

export function toCsv(workouts: ExportWorkout[], { timeZone, notes }: Options) {
  const header = [
    "fecha",
    "hora",
    "entrenamiento",
    "ejercicio",
    "tipo_de_carga",
    "serie",
    "calentamiento",
    "peso_kg",
    "repeticiones",
    "rir",
    "rpe",
    ...(notes ? ["nota_ejercicio", "nota_entrenamiento"] : []),
  ];
  const rows = workouts.flatMap((workout) =>
    workout.exercises.flatMap((exercise) =>
      exercise.sets.map((set, index) => [
        dayKey(workout.startedAt, timeZone),
        timeOfDay(workout.startedAt, timeZone),
        workout.name,
        exercise.name,
        exercise.loadType === "external" ? "peso levantado" : LOAD_NAMES[exercise.loadType],
        index + 1,
        set.warmup ? "sí" : "no",
        set.weight,
        set.reps,
        set.rir,
        set.rpe,
        ...(notes ? [exercise.notes, workout.notes] : []),
      ]),
    ),
  );
  // La marca inicial hace que Excel lea bien las tildes.
  return `\uFEFF${[header, ...rows].map((row) => row.map(cell).join(",")).join("\r\n")}\r\n`;
}

export function toJson(workouts: ExportWorkout[], { timeZone, notes }: Options) {
  const optional = (key: string, value: string | number | null) =>
    value === null || value === "" ? {} : { [key]: value };
  return JSON.stringify(
    {
      formato: "gympro.historial",
      version: 1,
      unidades: "kg",
      zona_horaria: timeZone,
      tipos_de_carga: LOAD_NAMES,
      entrenamientos: workouts.map((workout) => ({
        fecha: dayKey(workout.startedAt, timeZone),
        hora: timeOfDay(workout.startedAt, timeZone),
        nombre: workout.name,
        duracion_minutos: Math.round(workout.durationSeconds / 60),
        ...(notes ? optional("notas", workout.notes) : {}),
        ejercicios: workout.exercises.map((exercise) => ({
          nombre: exercise.name,
          musculo_principal: MUSCLES[exercise.muscle],
          tipo_de_carga: exercise.loadType,
          ...(notes ? optional("notas", exercise.notes) : {}),
          series: exercise.sets.map((set) => ({
            ...optional("peso_kg", set.weight),
            repeticiones: set.reps,
            ...optional("rir", set.rir),
            ...optional("rpe", set.rpe),
            calentamiento: set.warmup,
          })),
        })),
      })),
    },
    null,
    2,
  );
}
