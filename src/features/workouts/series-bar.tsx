import type { CSSProperties } from "react";
import type { Progress } from "./progress";

/**
 * Una barra por ejercicio: verde entera con al menos una serie hecha, apagada si no. El
 * color no va solo: el texto alternativo cuenta ejercicios, series y récords; el ejercicio
 * con récord es dorado y más alto. Todas miden lo mismo.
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
          data-hecha={span.touched ? "" : undefined}
          data-record={span.records ? "" : undefined}
          style={{ flexGrow: 1, "--fill": span.touched ? "100%" : "0%" } as CSSProperties}
        />
      ))}
    </div>
  );
}
