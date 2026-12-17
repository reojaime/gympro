import type { CSSProperties } from "react";
import type { Progress } from "./progress";

/**
 * Una barra por ejercicio: verde si están todas sus series, amarilla si hay alguna hecha
 * pero no todas, apagada si no hay ninguna. El
 * color no va solo: el texto alternativo cuenta ejercicios, series y récords. Todas miden lo mismo.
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
          data-parcial={span.touched && !span.complete ? "" : undefined}
          style={{ flexGrow: 1, "--fill": span.touched ? "100%" : "0%" } as CSSProperties}
        />
      ))}
    </div>
  );
}
