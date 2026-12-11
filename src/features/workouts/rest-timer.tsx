"use client";

import { BellRing, Timer, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { clock } from "./records";

let audio: AudioContext | undefined;

/** Los navegadores solo permiten sonido tras un toque: se prepara al completar la serie. */
export function prepareSound() {
  try {
    audio ??= new AudioContext();
    void audio.resume();
  } catch {
    // Sin sonido disponible: queda el aviso visual.
  }
}

function alertRestEnd() {
  navigator.vibrate?.([200, 100, 200]);
  if (!audio) return;
  for (const start of [0, 0.25, 0.5]) {
    const tone = audio.createOscillator();
    const volume = audio.createGain();
    tone.frequency.value = 880;
    volume.gain.value = 0.2;
    tone.connect(volume).connect(audio.destination);
    tone.start(audio.currentTime + start);
    tone.stop(audio.currentTime + start + 0.15);
  }
}

/**
 * Cuenta atrás calculada con la hora de fin (no sumando segundos), así sigue
 * siendo exacta tras recargar o volver de segundo plano.
 */
export function RestTimer({
  endsAt,
  onAdjust,
  onClose,
  noNav = false,
}: {
  endsAt: string;
  onAdjust: (seconds: number) => void;
  onClose: () => void;
  /** Pantalla sin la barra de navegación: el aviso va pegado abajo. */
  noNav?: boolean;
}) {
  const [now, setNow] = useState<number | null>(null);
  const alerted = useRef("");

  useEffect(() => {
    const tick = () => setNow(Date.now());
    const first = window.setTimeout(tick, 0);
    const timer = window.setInterval(tick, 250);
    document.addEventListener("visibilitychange", tick);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", tick);
    };
  }, []);

  const left = now === null ? null : Math.ceil((Date.parse(endsAt) - now) / 1000);

  useEffect(() => {
    if (left !== null && left <= 0 && left > -5 && alerted.current !== endsAt) {
      alerted.current = endsAt;
      alertRestEnd();
    }
  }, [left, endsAt]);

  // Un descanso que terminó hace rato ya no interesa.
  if (left === null || left < -60) return null;
  const over = left <= 0;

  return (
    <div
      data-descanso
      className={`fixed inset-x-0 z-10 px-3 pb-2 md:pb-4 ${
        noNav
          ? "bottom-[env(safe-area-inset-bottom)]"
          : "bottom-[calc(4rem+env(safe-area-inset-bottom))] md:bottom-0 md:left-24 lg:left-60"
      }`}
    >
      {/* Existe desde antes de terminar: así el lector de pantalla anuncia el final. */}
      <p className="sr-only" aria-live="assertive">
        {over ? "Descanso terminado" : ""}
      </p>
      <div
        className={`mx-auto flex max-w-md items-center gap-1 rounded-2xl border p-2 shadow-lg min-[360px]:gap-2 ${
          over ? "border-accent bg-accent text-accent-text" : "border-accent bg-raised"
        }`}
      >
        {over ? (
          <BellRing aria-hidden />
        ) : (
          <Timer aria-hidden className="hidden text-accent min-[360px]:block" />
        )}
        <p className="min-w-0 flex-1">
          <span className="block text-xs font-semibold">{over ? "¡A por la siguiente!" : "Descanso"}</span>
          <span role="timer" className="block text-2xl leading-tight font-black tabular-nums">
            {over ? "Terminado" : clock(left)}
          </span>
        </p>
        {!over && (
          <>
            <button type="button" onClick={() => onAdjust(-15)} className="btn px-2 min-[360px]:px-3">
              −15
            </button>
            <button type="button" onClick={() => onAdjust(15)} className="btn px-2 min-[360px]:px-3">
              +15
            </button>
          </>
        )}
        <button
          type="button"
          onClick={onClose}
          aria-label={over ? "Cerrar aviso" : undefined}
          className="btn px-2 min-[360px]:px-3"
        >
          {over ? <X aria-hidden /> : "Saltar"}
        </button>
      </div>
    </div>
  );
}
