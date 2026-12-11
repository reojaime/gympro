"use client";

import { CloudOff } from "lucide-react";
import { useEffect, useState } from "react";
import { Logger } from "@/features/workouts/logger";
import { loadSnapshot, type Snapshot } from "./snapshot";
import { useElsewhere } from "./use-elsewhere";

/** Lo que se ve al abrir la aplicación sin Internet: el entrenamiento guardado aquí. */
export function OfflineScreen() {
  const [saved, setSaved] = useState<Snapshot | null | undefined>(undefined);
  const [online, setOnline] = useState(false);
  const elsewhere = useElsewhere(saved?.userId);

  useEffect(() => {
    // Se lee una sola vez: después manda la pantalla del entrenamiento.
    const first = window.setTimeout(() => setSaved(loadSnapshot()), 0);
    const back = () => setOnline(true);
    const lost = () => setOnline(false);
    // Con la aplicación dormida, el aviso de que ha vuelto la conexión puede perderse.
    const visible = () => {
      if (document.visibilityState === "visible") setOnline(navigator.onLine);
    };
    window.addEventListener("online", back);
    window.addEventListener("offline", lost);
    document.addEventListener("visibilitychange", visible);
    return () => {
      window.clearTimeout(first);
      window.removeEventListener("online", back);
      window.removeEventListener("offline", lost);
      document.removeEventListener("visibilitychange", visible);
    };
  }, []);

  if (saved === undefined) return <p className="text-muted">Cargando…</p>;

  return (
    <>
      {/* Con otra cuenta abierta no se invita a seguir apuntando. */}
      <div hidden={elsewhere} className="card mx-auto flex w-full max-w-3xl flex-col gap-1 p-3">
        <div className="flex items-center gap-2">
          <p role="status" className="flex min-w-0 flex-1 items-center gap-2 font-semibold">
            <CloudOff aria-hidden className="shrink-0 text-danger" size={20} />
            {online ? "Parece que ya hay conexión." : "Modo sin conexión."}
          </p>
          {/* Navegación completa a propósito: pide la página al servidor. */}
          <a href={saved ? `/entrenar/${saved.workout.session.id}` : "/inicio"} className="btn shrink-0">
            Volver
          </a>
        </div>
        <p className="text-sm text-muted">
          {saved
            ? "Puedes seguir apuntando. Para finalizar hace falta conexión."
            : "No hay ningún entrenamiento abierto guardado en este dispositivo. Para ver lo demás hace falta Internet."}
        </p>
      </div>
      {saved && (
        <Logger
          noNav
          userId={saved.userId}
          initial={saved.workout}
          history={saved.history}
          library={saved.library}
          setups={saved.setups}
        />
      )}
    </>
  );
}
