import { ChevronRight, ClipboardList, Dumbbell, History } from "lucide-react";
import Link from "next/link";
import { PageHeader } from "@/components/ui";
import { listRoutines } from "@/features/routines/data";
import { must, userDb } from "@/lib/user-db";

const date = new Intl.DateTimeFormat("es-ES", { dateStyle: "full", timeZone: "Europe/Madrid" });

export default async function HomePage() {
  const { supabase, user } = await userDb();
  const [profile, routines, library, custom, sessions] = await Promise.all([
    supabase.from("profiles").select("display_name").eq("id", user.id).single(),
    listRoutines(),
    supabase.from("exercises").select("id", { count: "exact", head: true }),
    supabase
      .from("custom_exercises")
      .select("id", { count: "exact", head: true })
      .eq("is_archived", false),
    supabase
      .from("workout_sessions")
      .select("id, name, started_at")
      .eq("status", "completed")
      .order("started_at", { ascending: false })
      .limit(1),
  ]);
  const name = must(profile)!.display_name;
  const lastSession = must(sessions)![0];
  if (library.error || custom.error) throw new Error("No se pudo contar los ejercicios");
  const exerciseCount = (library.count ?? 0) + (custom.count ?? 0);
  const active = routines.filter((routine) => !routine.is_archived);

  const shortcuts = [
    {
      href: "/rutinas",
      Icon: ClipboardList,
      value: active.length,
      label: active.length === 1 ? "rutina" : "rutinas",
      action: "Ver rutinas",
    },
    {
      href: "/ejercicios",
      Icon: Dumbbell,
      value: exerciseCount,
      label: exerciseCount === 1 ? "ejercicio" : "ejercicios",
      action: "Abrir biblioteca",
    },
  ];

  return (
    <>
      <PageHeader title={name ? `Hola, ${name}` : "Hola"}>
        {name ? (
          "Esto es lo que tienes preparado."
        ) : (
          <Link href="/perfil" className="underline">
            Añade tu nombre en el perfil
          </Link>
        )}
      </PageHeader>

      <ul className="grid grid-cols-2 gap-3">
        {shortcuts.map(({ href, Icon, value, label, action }) => (
          <li key={href}>
            <Link href={href} className="card flex h-full flex-col gap-3 p-4 hover:border-accent sm:p-6">
              <Icon aria-hidden size={26} className="text-accent" />
              <span>
                <span className="block text-4xl font-black tracking-tight">{value}</span>
                <span className="text-muted">{label}</span>
              </span>
              <span className="mt-auto flex items-center gap-1 text-sm font-semibold text-accent">
                {action}
                <ChevronRight aria-hidden size={16} />
              </span>
            </Link>
          </li>
        ))}
      </ul>

      <div className="grid items-start gap-5 lg:grid-cols-2">
        <section aria-labelledby="tus-rutinas" className="flex flex-col gap-3">
          <h2 id="tus-rutinas" className="text-xl font-bold">
            Tus rutinas
          </h2>
          {active.length === 0 ? (
            <div className="card flex flex-col items-center gap-3 px-6 py-8 text-center">
              <ClipboardList aria-hidden size={36} className="text-accent" />
              <p className="font-semibold">Crea tu primera rutina</p>
              <p className="text-sm text-muted">Organiza tus días y elige los ejercicios.</p>
              <Link href="/rutinas" className="btn btn-primary">
                Crear rutina
              </Link>
            </div>
          ) : (
            <ul className="card divide-y divide-line">
              {active.slice(0, 4).map((routine) => (
                <li key={routine.id}>
                  <Link href={`/rutinas/${routine.id}`} className="flex min-h-14 items-center gap-3 px-4 py-3">
                    <span className="min-w-0 flex-1 font-semibold break-words">{routine.name}</span>
                    <ChevronRight aria-hidden className="text-accent" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section aria-labelledby="ultima-sesion" className="flex flex-col gap-3">
          <h2 id="ultima-sesion" className="text-xl font-bold">
            Última sesión
          </h2>
          <Link
            href={lastSession ? `/entrenar/${lastSession.id}` : "/entrenar"}
            className="card flex items-start gap-4 p-5 hover:border-accent"
          >
            <History aria-hidden size={26} className="shrink-0 text-muted" />
            {lastSession ? (
              <div>
                <p className="font-semibold">{lastSession.name}</p>
                <p className="text-sm text-muted">{date.format(new Date(lastSession.started_at))}</p>
              </div>
            ) : (
              <div>
                <p className="font-semibold">Sin entrenamientos todavía</p>
                <p className="text-sm text-muted">Toca aquí para empezar el primero.</p>
              </div>
            )}
          </Link>
        </section>
      </div>
    </>
  );
}
