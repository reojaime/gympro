import { cookies } from "next/headers";
import { Suspense, type ReactNode } from "react";
import { ActiveWorkout } from "@/components/active-workout";
import { AppNav } from "@/components/app-nav";
import { ConflictNotice } from "@/components/notice";
import { TimeZoneSync } from "@/components/time-zone";
import { AccountGuard } from "@/features/auth/account-guard";
import { ACCOUNT_COOKIE } from "@/features/auth/account-mark";
import { OfflineCopy } from "@/features/offline/offline-copy";
import { getTimeZone } from "@/lib/time-zone";
import { userDb } from "@/lib/user-db";

// El contenido privado se genera en cada petición: nunca se prerrenderiza ni se
// cachea. Cada página sigue llamando a requireUser().
export const dynamic = "force-dynamic";

export default async function PrivateLayout({ children }: { children: ReactNode }) {
  const { supabase, user } = await userDb();
  // Si esta consulta falla solo se pierde el aviso, no la pantalla.
  const { data: open, error } = await supabase
    .from("workout_sessions")
    .select("id, name, status")
    .in("status", ["active", "paused"])
    .maybeSingle();

  return (
    <>
      <OfflineCopy
        renderId={crypto.randomUUID()}
        userId={user.id}
        openSessionId={error ? undefined : (open?.id ?? null)}
        seenMark={(await cookies()).get(ACCOUNT_COOKIE)?.value ?? null}
      />
      <TimeZoneSync current={await getTimeZone()} />
      {/* Con otra cuenta abierta se oculta todo; al cambiar de dueño se empieza de cero. */}
      <AccountGuard key={user.id} userId={user.id}>
        <a
          href="#contenido"
          className="btn btn-primary sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-20"
        >
          Saltar al contenido
        </a>
        <AppNav />
        <div className="md:pl-24 lg:pl-60">
          <main
            id="contenido"
            className="mx-auto flex w-full max-w-6xl flex-col gap-5 px-4 pt-6 pb-28 md:px-8 md:pb-10 lg:pt-8"
          >
            <Suspense>
              <ConflictNotice />
            </Suspense>
            {open && <ActiveWorkout id={open.id} name={open.name} paused={open.status === "paused"} />}
            {children}
          </main>
        </div>
      </AccountGuard>
    </>
  );
}
