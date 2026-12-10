import { randomUUID } from "node:crypto";
import { PageHeader } from "@/components/ui";
import { requireUser } from "@/features/auth/session";
import { ExerciseForm } from "@/features/exercises/exercise-form";

export const metadata = { title: "Nuevo ejercicio" };

export default async function NewExercisePage() {
  await requireUser();
  return (
    <>
      <PageHeader title="Nuevo ejercicio" back={{ href: "/ejercicios", label: "Ejercicios" }}>
        Solo lo verás tú.
      </PageHeader>
      <div className="w-full max-w-2xl">
        <ExerciseForm id={randomUUID()} mode="new" />
      </div>
    </>
  );
}
