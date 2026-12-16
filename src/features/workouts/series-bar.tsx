import type { CSSProperties } from "react";
import type { Progress } from "./progress";

/**
 * Un bloque por ejercicio, con un segmento por serie dentro. El color no va solo: el texto
 * alternativo cuenta ejercicios, series y récords, y el segmento de récord es además más alto.
 */
export function SeriesBar({ progress }: { progress: Progress }) {
  if (!progress.segments.length) return null;
  return (
    <div
      role="img"
      aria-label={progress.label}
      className="series"
      // Con muchas series, los huecos se encogen para que la barra quepa (globals.css).
      style={{ "--series-n": progress.segments.length } as CSSProperties}
    >
      {progress.exercises.map((span) => (
        <div key={span.id} className="series-group" style={{ flexGrow: span.total }}>
          {progress.segments
            .filter((segment) => segment.exercise === span.id)
            .map((segment) => (
              <span
                key={segment.id}
                data-hecha={segment.done ? "" : undefined}
                data-record={segment.record ? "" : undefined}
              />
            ))}
        </div>
      ))}
    </div>
  );
}
