import type { CSSProperties } from "react";
import type { Progress } from "./progress";

/**
 * Un segmento por serie efectiva. El color no va solo: el texto alternativo cuenta
 * las series hechas y los récords, y el segmento de récord es además más alto.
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
      {progress.segments.map((segment) => (
        <span
          key={segment.id}
          data-hecha={segment.done ? "" : undefined}
          data-record={segment.record ? "" : undefined}
          data-hueco={segment.gap ? "" : undefined}
        />
      ))}
    </div>
  );
}
