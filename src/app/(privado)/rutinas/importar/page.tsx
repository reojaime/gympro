import { PageHeader } from "@/components/ui";
import { requireUser } from "@/features/auth/session";
import { listExercises } from "@/features/exercises/data";
import { listRoutines } from "@/features/routines/data";
import { ImportWizard } from "@/features/routines/import/import-wizard";
import { buildPrompt } from "@/features/routines/import/prompt";

export const metadata = { title: "Importar rutina desde IA" };

export default async function ImportRoutinePage() {
  const user = await requireUser();
  const [exercises, routines] = await Promise.all([listExercises(), listRoutines()]);

  return (
    <>
      <PageHeader title="Importar rutina desde IA" back={{ href: "/rutinas", label: "Rutinas" }}>
        Pega la rutina que te prepare Gemini, revísala y guárdala.
      </PageHeader>
      <div className="mx-auto w-full max-w-3xl">
        <ImportWizard
          userId={user.id}
          exercises={exercises}
          routineNames={routines.map((routine) => routine.name)}
          prompt={buildPrompt(exercises)}
        />
      </div>
    </>
  );
}
