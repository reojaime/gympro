import type { CSSProperties } from "react";
import type { Progress } from "./progress";

/**
 * Una barra por ejercicio que se llena según sus series hechas. El color no va solo: el
 * texto alternativo cuenta ejercicios, series y récords; el ejercicio con récord es dorado
 * y más alto. El ancho de cada barra es proporcional a su número de series.
 */
export function SeriesBar({ progress }: { progress: Progress }) {
  if (!progress.segments.length) return null;
  return (
    <div
      role="img"
      aria-label={progress.label}
      className="series"
      style={{ "--series-n": progress.exercises.length } as CSSProperties}
    >
      {progress.exercises.map((span) => (
        <span
          key={span.id}
          className="series-bar"
          data-hecha={span.complete ? "" : undefined}
          data-record={span.records ? "" : undefined}
          style={{ flexGrow: span.total, "--fill": `${(span.done / span.total) * 100}%` } as CSSProperties}
        />
      ))}
    </div>
  );
}
