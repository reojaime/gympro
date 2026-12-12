// Etapa 0: P15 sobre el componente real, sin navegador. Datos inventados.
// La prueba "REPRODUCE" PASA mientras el defecto exista.
import { describe, expect, it, vi } from "vitest";
import type { ExerciseRow } from "@/features/workouts/types";

const react = vi.hoisted(() => ({ slots: [] as unknown[], next: 0 }));
vi.mock("react", async (original) => ({
  ...(await original<typeof import("react")>()),
  useState(initial: unknown) {
    const at = react.next++;
    if (!(at in react.slots)) {
      react.slots[at] = typeof initial === "function" ? (initial as () => unknown)() : initial;
    }
    const set = (value: unknown) => {
      react.slots[at] =
        typeof value === "function" ? (value as (v: unknown) => unknown)(react.slots[at]) : value;
    };
    return [react.slots[at], set];
  },
  useRef(initial: unknown) {
    const at = react.next++;
    if (!(at in react.slots)) react.slots[at] = { current: initial };
    return react.slots[at];
  },
}));

const { ExerciseCard } = await import("@/features/workouts/exercise-card");

type Node = { type: unknown; props: Record<string, unknown> };
/** Todos los elementos del árbol que devuelve un componente, sin ejecutar los hijos. */
function elements(node: unknown): Node[] {
  if (Array.isArray(node)) return node.flatMap(elements);
  if (!node || typeof node !== "object" || !("props" in node)) return [];
  const element = node as Node;
  return [element, ...elements(element.props.children)];
}

const exercise = {
  id: "ej",
  exerciseId: "press",
  name: "Press",
  loadType: "external",
  position: 0,
  targetSets: 3,
  repsMin: 6,
  repsMax: 8,
  targetWeight: 60,
  targetRir: null,
  targetRpe: null,
  restSeconds: 90,
  notes: "",
  version: 1,
} satisfies ExerciseRow;

describe("REPRODUCE: P15", () => {
  it("un formulario abierto guarda valores antiguos con la versión nueva", () => {
    const saved: ExerciseRow[] = [];
    const store = {
      workout: { session: { status: "active" }, exercises: [], sets: [] },
      saveExercise: (next: ExerciseRow) => saved.push(next),
    };
    const card = (row: ExerciseRow) => {
      react.next = 0;
      return elements(
        ExerciseCard({
          exercise: row,
          sets: [],
          exerciseSets: [],
          history: { bests: [], sessions: [] },
          userId: "u",
          setup: null,
          onSetup: () => {},
          machine: false,
          store: store as never,
          historyMode: false,
          position: 0,
          total: 1,
          onMove: () => {},
        }),
      );
    };

    // Se abren las opciones con la versión 1.
    const open = card(exercise).find((e) => e.props["aria-label"] === "Opciones de Press")!;
    (open.props.onClick as () => void)();
    // Con el formulario abierto llega un cambio de otro dispositivo (versión 2).
    const remote = { ...exercise, targetWeight: 80, version: 2 };
    const form = card(remote).find((e) => typeof e.props.draft === "object")!;
    // Se pulsa «Guardar cambios» sin haber tocado nada.
    react.next = 100;
    const button = elements((form.type as (p: unknown) => unknown)(form.props)).find(
      (e) => e.props.children === "Guardar cambios",
    )!;
    (button.props.onClick as () => void)();

    expect(saved).toHaveLength(1);
    expect(saved[0]).toMatchObject({ targetWeight: 60, version: 2 });
  });
});
