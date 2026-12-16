"use client";

import { useState, useSyncExternalStore } from "react";
import { screenPreference, setScreenPreference } from "@/features/workouts/screen";

function subscribe(update: () => void) {
  window.addEventListener("storage", update);
  window.addEventListener("gympro-screen", update);
  window.addEventListener("pageshow", update);
  document.addEventListener("visibilitychange", update);
  return () => {
    window.removeEventListener("storage", update);
    window.removeEventListener("gympro-screen", update);
    window.removeEventListener("pageshow", update);
    document.removeEventListener("visibilitychange", update);
  };
}

export function ScreenSetting({ userId }: { userId: string }) {
  const value = useSyncExternalStore(subscribe, () => screenPreference(userId), () => null);
  const [failed, setFailed] = useState(false);
  return (
    <div className="card p-4">
      <label className="flex min-h-12 cursor-pointer items-center gap-3 font-semibold">
        <input
          type="checkbox"
          className="size-6 shrink-0 accent-accent-ink"
          aria-describedby="screen-help screen-status"
          checked={value === "on"}
          disabled={value !== "on" && value !== "off"}
          onChange={(event) => {
            const saved = setScreenPreference(userId, event.target.checked);
            setFailed(!saved);
            if (saved) window.dispatchEvent(new Event("gympro-screen"));
          }}
        />
        Mantener pantalla encendida
      </label>
      <p id="screen-help" className="text-sm text-muted">
        Durante el entrenamiento y los descansos, solo en este dispositivo. El sistema puede
        apagar la pantalla. Puedes bloquearla con el botón lateral.
      </p>
      <p id="screen-status" role="status" className="text-sm text-danger">
        {value === "unsupported" ? "Este navegador no permite mantener la pantalla encendida."
          : value === "unavailable" ? "No se puede leer el ajuste en este dispositivo."
          : failed ? "No se pudo guardar el cambio. Vuelve a intentarlo." : ""}
      </p>
    </div>
  );
}
