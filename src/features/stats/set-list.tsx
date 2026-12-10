import type { LoadType } from "@/features/exercises/catalog";
import { describeSet, formatNumber } from "@/features/workouts/records";
import type { DoneSet } from "./data";

export function SetList({ sets, loadType }: { sets: DoneSet[]; loadType: LoadType }) {
  return (
    <ol className="flex flex-col">
      {sets.map((set, index) => (
        <li key={index} className="tabular-nums">
          {describeSet(set, loadType)}
          <span className="text-sm text-muted">
            {set.warmup && " · calentamiento"}
            {set.rir !== null && ` · RIR ${formatNumber(set.rir)}`}
            {set.rpe !== null && ` · RPE ${formatNumber(set.rpe)}`}
          </span>
        </li>
      ))}
    </ol>
  );
}
