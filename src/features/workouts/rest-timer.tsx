"use client";

import { BellRing, Pause, Timer, X } from "lucide-react";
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

/** Sitio fijo de abajo: lo comparten el descanso y el aviso de pausa. */
const bottomBar = (noNav: boolean) =>
  `fixed inset-x-0 z-10 px-3 pb-2 md:pb-4 ${
    noNav
      ? "bottom-[env(safe-area-inset-bottom)]"
      : "bottom-[calc(4rem+env(safe-area-inset-bottom))] md:bottom-0 md:left-24 lg:left-60"
  }`;

/** En pausa, donde saldría el cronómetro: se ve antes y después de marcar una serie. */
export function PauseBar({
  busy,
  error,
  onResume,
  noNav = false,
}: {
  busy: boolean;
  /** Por qué no se ha podido reanudar. */
  error: string;
  onResume: () => void;
  noNav?: boolean;
}) {
  return (
    <div data-descanso className={bottomBar(noNav)}>
      <div className="board mx-auto flex max-w-md items-center gap-2 rounded-2xl border border-board-line p-2 shadow-lg">
        <Pause aria-hidden className="hidden shrink-0 text-accent min-[360px]:block" />
        <div className="min-w-0 flex-1 text-sm leading-snug">
          <p role="status">
            <strong className="block text-base font-bold">Entrenamiento en pausa</strong>
            <span className="text-board-muted">Puedes marcar series, pero el descanso no empieza.</span>
          </p>
          {error && (
            <p role="alert" className="pt-1 text-board-danger">
              {error}
            </p>
          )}
        </div>
        <button
          type="button"
          data-un-toque="reanudar"
          disabled={busy}
          onClick={onResume}
          className="btn btn-primary shrink-0 px-3"
        >
          Reanudar
        </button>
      </div>
    </div>
  );
}

/**
 * Cuenta atrás calculada con la hora de fin (no sumando segundos), así sigue
 * siendo exacta tras recargar o volver de segundo plano.
 */
export function RestTimer({
  endsAt,
  startedAt,
  onAdjust,
  onClose,
  noNav = false,
}: {
  endsAt: string;
  /** Hora en que se completó la serie: sirve solo para dibujar la barra. */
  startedAt?: string | null;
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

  // Barra: lo que queda del descanso total (hora de fin − hora en que se completó la serie).
  // Se calcula con horas guardadas, así es exacta tras recargar y tras −15 / +15.
  const total = startedAt ? (Date.parse(endsAt) - Date.parse(startedAt)) / 1000 : NaN;
  const remaining = Number.isFinite(total) && total > 0 ? Math.min(1, Math.max(0, left / total)) : null;

  return (
    <div
      data-descanso
      className={bottomBar(noNav)}
    >
      {/* Existe desde antes de terminar: así el lector de pantalla anuncia el final. */}
      <p className="sr-only" aria-live="assertive">
        {over ? "Descanso terminado" : ""}
      </p>
      <div
        className={`relative mx-auto flex max-w-md items-center gap-2 overflow-hidden rounded-2xl border px-2 pt-2 pb-3 shadow-lg ${
          over ? "border-accent bg-accent text-accent-text" : "board border-board-line"
        }`}
      >
        {over ? (
          <BellRing aria-hidden className="shrink-0" />
        ) : (
          <Timer aria-hidden className="hidden shrink-0 text-accent min-[360px]:block" />
        )}
        <p className="min-w-0 flex-1">
          <span className={`block text-xs font-semibold ${over ? "" : "text-board-muted"}`}>
            {over ? "¡A por la siguiente!" : "Descanso"}
          </span>
          <span
            role="timer"
            className={`block leading-none font-black tabular-nums ${
              over ? "text-2xl" : "text-4xl min-[400px]:text-5xl"
            }`}
          >
            {over ? "Terminado" : clock(left)}
          </span>
        </p>
        {!over && (
          <>
            <button type="button" onClick={() => onAdjust(-15)} className="btn min-w-11 px-2 min-[360px]:px-3">
              −15
            </button>
            <button type="button" onClick={() => onAdjust(15)} className="btn min-w-11 px-2 min-[360px]:px-3">
              +15
            </button>
          </>
        )}
        <button
          type="button"
          data-un-toque="saltar"
          onClick={onClose}
          aria-label={over ? "Cerrar aviso" : undefined}
          className="btn min-w-11 px-2 min-[360px]:px-3"
        >
          {over ? <X aria-hidden /> : "Saltar"}
        </button>
        {/* Barra discreta: la cifra y el lector de pantalla ya dan el dato; esto es solo visual. */}
        {!over && remaining !== null && (
          <span aria-hidden className="absolute inset-x-0 bottom-0 h-1 bg-board-off">
            <span
              className="block h-full origin-left bg-accent transition-transform duration-300 ease-linear motion-reduce:transition-none"
              style={{ transform: `scaleX(${remaining})` }}
            />
          </span>
        )}
      </div>
    </div>
  );
}
