/**
 * Relaciona el nombre importado con un ejercicio existente. Solo es automático con el
 * nombre o un alias exactos y sin contradicciones; todo lo demás lo decide la persona.
 * Así el historial y los récords siguen unidos al mismo ejercicio.
 */
import { normalize, type Equipment, type Exercise, type LoadType } from "../../exercises/catalog.ts";
import { ALIASES, GENERIC } from "./aliases.ts";

export type Match = {
  status: "exact" | "doubtful" | "unknown";
  /** El primero es el reconocido; en caso de duda, de más a menos parecido. */
  id?: string;
  candidates: string[];
};

/** Sin mayúsculas, tildes ni signos: "Pull-Ups" y "pull ups" son lo mismo. */
export function exerciseKey(name: string) {
  return normalize(name).replace(/[^a-z0-9]+/g, " ").trim();
}

const FILLER = new Set(["de", "del", "con", "en", "el", "la", "al", "a", "the", "with", "on"]);
const words = (name: string) =>
  new Set(
    exerciseKey(name)
      .split(" ")
      .filter((word) => word && !FILLER.has(word))
      .map((word) => word.replace(/(?<=\w{3})s$/, "")),
  );

function similarity(a: Set<string>, b: Set<string>) {
  const shared = [...a].filter((word) => b.has(word)).length;
  return shared ? shared / (a.size + b.size - shared) : 0;
}

const GENERIC_KEYS = new Map(
  Object.entries(GENERIC).map(([name, variants]) => [exerciseKey(name), variants]),
);

const namesOf = (exercise: Exercise) => [
  exercise.name,
  // Los alias son de la biblioteca; un ejercicio propio solo responde a su nombre.
  ...(!exercise.custom && Object.hasOwn(ALIASES, exercise.name) ? ALIASES[exercise.name] : []),
];

export function matchExercise(
  item: { name: string; load_type: LoadType | null; equipment: Equipment | null },
  exercises: Exercise[],
): Match {
  const key = exerciseKey(item.name);
  if (!key) return { status: "unknown", candidates: [] };
  const same = exercises.filter((e) => namesOf(e).some((name) => exerciseKey(name) === key));
  const fits = (e: Exercise) =>
    (!item.load_type || e.load_type === item.load_type) &&
    (!item.equipment || e.equipment === item.equipment);

  if (same.length === 1 && fits(same[0])) {
    return { status: "exact", id: same[0].id, candidates: [same[0].id] };
  }

  const wanted = words(item.name);
  const similar = exercises
    .map((exercise) => ({
      exercise,
      score: Math.max(...namesOf(exercise).map((name) => similarity(wanted, words(name)))),
    }))
    .filter(({ score }) => score >= 0.2)
    // A igualdad de parecido, antes los que cuadran con el material y el tipo de carga.
    .sort(
      (a, b) =>
        Number(fits(b.exercise)) - Number(fits(a.exercise)) ||
        b.score - a.score ||
        a.exercise.name.localeCompare(b.exercise.name, "es"),
    )
    .map(({ exercise }) => exercise);

  // Si el nombre vale para varios, esos van delante: que ninguno se quede fuera.
  const variants = GENERIC_KEYS.get(key) ?? [];
  const generic = exercises
    .filter((e) => !e.custom && variants.includes(e.name))
    .sort((a, b) => Number(fits(b)) - Number(fits(a)));

  const candidates = [...new Set([...same, ...generic, ...similar].map((e) => e.id))].slice(0, 6);
  return { status: candidates.length ? "doubtful" : "unknown", candidates };
}
