export const MUSCLES = {
  chest: "Pecho",
  back: "Espalda",
  shoulders: "Hombros",
  biceps: "Bíceps",
  triceps: "Tríceps",
  forearms: "Antebrazos",
  abs: "Abdomen",
  quadriceps: "Cuádriceps",
  hamstrings: "Isquiosurales",
  glutes: "Glúteos",
  calves: "Gemelos",
  full_body: "Cuerpo completo",
  other: "Otros",
} as const;

export const EQUIPMENT = {
  barbell: "Barra",
  dumbbell: "Mancuernas",
  machine: "Máquina",
  cable: "Polea",
  bodyweight: "Peso corporal",
  kettlebell: "Kettlebell",
  band: "Banda elástica",
  other: "Otro",
} as const;

export const LOAD_TYPES = {
  external: "Peso levantado",
  bodyweight: "Peso corporal (con lastre opcional)",
  assisted: "Asistido (el peso es la ayuda)",
} as const;

export type Muscle = keyof typeof MUSCLES;
export type Equipment = keyof typeof EQUIPMENT;
export type LoadType = keyof typeof LOAD_TYPES;

export type Exercise = {
  id: string;
  name: string;
  primary_muscle: Muscle;
  secondary_muscles: Muscle[];
  equipment: Equipment;
  load_type: LoadType;
  custom: boolean;
  favorite: boolean;
};

export type Filters = { query: string; muscle: string; equipment: string; favorites: boolean };

/** Minúsculas y sin tildes, para que "biceps" encuentre "Bíceps". */
export function normalize(text: string) {
  return text.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().trim();
}

export function filterExercises(list: Exercise[], filters: Filters) {
  const words = normalize(filters.query).split(/\s+/).filter(Boolean);
  return list
    .filter((exercise) => {
      if (filters.favorites && !exercise.favorite) return false;
      if (filters.equipment && exercise.equipment !== filters.equipment) return false;
      if (
        filters.muscle &&
        exercise.primary_muscle !== filters.muscle &&
        !exercise.secondary_muscles.includes(filters.muscle as Muscle)
      ) {
        return false;
      }
      const name = normalize(exercise.name);
      return words.every((word) => name.includes(word));
    })
    .sort(
      (a, b) => Number(b.favorite) - Number(a.favorite) || a.name.localeCompare(b.name, "es"),
    );
}

/** Largo máximo de los ajustes de una máquina: caben junto al nombre. */
export const SETUP_MAX = 60;
