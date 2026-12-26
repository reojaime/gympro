// La pantalla de entrenar de verdad (Logger, cola y estilos) con un entrenamiento inventado.
import { createRoot } from "react-dom/client";
import { AppNav } from "@/components/app-nav";
import { Logger } from "@/features/workouts/logger";
import type { History, Workout } from "@/features/workouts/types";
import "@/app/globals.css";
import { readServer, writeServer } from "./doubles";

const USER = "00000000-0000-4000-8000-000000000001";
const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const options = new URLSearchParams(location.search);

/** Un ejercicio con doce series ya escritas (60 kg × 8) y las `hechas` primeras marcadas. */
function invented(): Workout {
  return {
    session: {
      id: uuid(2),
      name: "Entrenamiento inventado",
      status: "active",
      startedAt: new Date(Date.now() - 600_000).toISOString(),
      endedAt: null,
      pausedAt: null,
      pausedSeconds: 0,
      notes: "",
    },
    exercises: [
      {
        id: uuid(3),
        exerciseId: uuid(4),
        name: "Press inventado",
        loadType: "external",
        position: 0,
        targetSets: 12,
        repsMin: 8,
        repsMax: 10,
        targetWeight: 60,
        targetRir: null,
        targetRpe: null,
        restSeconds: Number(options.get("descanso") ?? 90),
        notes: "",
        version: 1,
      },
    ],
    sets: Array.from({ length: 12 }, (_, position) => position < Number(options.get("hechas"))).map((completed, position) => ({
      id: uuid(100 + position),
      exerciseRowId: uuid(3),
      position,
      weight: 60,
      reps: 8,
      rir: null,
      rpe: null,
      warmup: false,
      completed,
      completedAt: completed ? new Date(Date.now() - 300_000).toISOString() : null,
      restEndsAt: null,
      version: 1,
    })),
  };
}

/** Con `?anterior`, la última vez se hicieron las mismas series con menos peso. */
const history: History = {
  bests: [],
  sessions: options.has("anterior")
    ? [
        {
          exercise: uuid(4),
          loadType: "external",
          sessionId: uuid(5),
          at: "2026-01-01T10:00:00.000Z",
          name: "Entrenamiento inventado",
          sessionNotes: "",
          notes: "",
          sets: Array.from({ length: 12 }, () => ({ weight: 50, reps: 8, rir: null, rpe: null, warmup: false })),
        },
      ]
    : [],
};

// Al recargar se conserva lo que hubiera, como con el servidor real.
if (!readServer()) writeServer(invented());

createRoot(document.getElementById("raiz")!).render(
  <>
    <AppNav />
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-5 px-4 pt-6 pb-28">
      <Logger userId={USER} initial={readServer()!} history={history} library={[]} />
    </main>
  </>,
);
