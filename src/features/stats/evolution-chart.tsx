"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import type { LoadType } from "@/features/exercises/catalog";
import { describeSet, formatNumber } from "@/features/workouts/records";
import {
  points,
  since,
  ticks,
  weightsUsed,
  type Metric,
  type Point,
  type StatSession,
} from "./evolution";

const PERIODS = [
  { label: "1 mes", months: 1 },
  { label: "3 meses", months: 3 },
  { label: "6 meses", months: 6 },
  { label: "1 año", months: 12 },
  { label: "Todo", months: null },
];

const WEIGHT_NAMES: Record<LoadType, string> = {
  external: "Peso máximo",
  assisted: "Menor ayuda",
  bodyweight: "Lastre máximo",
};

const HEIGHT = 220;
const EDGE = { left: 44, right: 12, top: 12, bottom: 28 };

const chip =
  "min-h-11 rounded-lg border border-line px-3 text-sm font-semibold text-muted focus-visible:outline-2 focus-visible:outline-accent aria-pressed:border-accent aria-pressed:text-accent";

/** El peso que más días se ha usado: con él hay más que comparar. */
function usualWeight(sessions: StatSession[], loadType: LoadType) {
  const days = weightsUsed(sessions, loadType).map((weight) => ({
    weight,
    count: points(sessions, loadType, "repsAtWeight", weight).length,
  }));
  return days.sort((a, b) => b.count - a.count)[0]?.weight;
}

export function EvolutionChart({
  sessions,
  loadType,
  oneRm,
  timeZone,
  now,
}: {
  sessions: StatSession[];
  loadType: LoadType;
  oneRm: boolean;
  timeZone: string;
  now: string;
}) {
  const weights = weightsUsed(sessions, loadType);
  const metrics: { key: Metric; label: string }[] = [
    { key: "weight", label: WEIGHT_NAMES[loadType] },
    { key: "reps", label: "Repeticiones" },
    { key: "repsAtWeight", label: "Reps con un peso" },
    ...(oneRm ? [{ key: "oneRm" as const, label: "1RM estimado" }] : []),
  ];
  const [metric, setMetric] = useState<Metric>(
    loadType === "bodyweight" && !weights.some((w) => w > 0) ? "reps" : "weight",
  );
  const [months, setMonths] = useState<number | null>(null);
  const [atWeight, setAtWeight] = useState(() => usualWeight(sessions, loadType));
  const [picked, setPicked] = useState("");
  const [width, setWidth] = useState(0);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = box.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const list = since(points(sessions, loadType, metric, atWeight), months, new Date(now));
  const found = list.findIndex((p) => p.sessionId === picked);
  const index = found >= 0 ? found : list.length - 1;
  const selected: Point | undefined = list[index];

  const date = (at: string, year = true) =>
    new Intl.DateTimeFormat("es-ES", {
      day: "numeric",
      month: "short",
      ...(year ? { year: "numeric" } : {}),
      timeZone,
    }).format(new Date(at));

  const weightName = (weight: number) =>
    loadType === "bodyweight"
      ? weight > 0
        ? `+${formatNumber(weight)} kg`
        : "Sin lastre"
      : `${formatNumber(weight)} kg${loadType === "assisted" ? " de ayuda" : ""}`;

  const valueText = (point: Point) => {
    if (metric === "oneRm") return `≈ ${formatNumber(point.value)} kg estimados`;
    if (metric === "weight") return weightName(point.value);
    return `${point.value} reps`;
  };

  const times = list.map((p) => Date.parse(p.at));
  const values = list.map((p) => p.value);
  const whole = metric === "reps" || metric === "repsAtWeight";
  const marks = list.length ? ticks(Math.min(...values), Math.max(...values), whole) : [0, 1];
  const [low, high] = [marks[0], marks[marks.length - 1]];
  const inner = Math.max(0, width - EDGE.left - EDGE.right - 16);
  const [first, last] = [times[0], times[times.length - 1]];
  // Las fechas van a escala: dos meses sin entrenar ocupan dos meses.
  const x = (time: number) =>
    EDGE.left + 8 + (last === first ? inner / 2 : ((time - first) / (last - first)) * inner);
  const y = (value: number) =>
    EDGE.top + (1 - (value - low) / (high - low)) * (HEIGHT - EDGE.top - EDGE.bottom);

  const pick = (position: number) => {
    const point = list[Math.min(list.length - 1, Math.max(0, position))];
    if (point) setPicked(point.sessionId);
  };
  const onPointer = (event: PointerEvent<SVGSVGElement>) => {
    const at = event.clientX - event.currentTarget.getBoundingClientRect().left;
    const distances = times.map((time) => Math.abs(x(time) - at));
    pick(distances.indexOf(Math.min(...distances)));
  };
  const onKey = (event: KeyboardEvent) => {
    const next = {
      ArrowLeft: index - 1,
      ArrowRight: index + 1,
      Home: 0,
      End: list.length - 1,
    }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    pick(next);
  };

  const title = metrics.find((m) => m.key === metric)!.label;

  return (
    <div className="flex flex-col gap-3">
      <div role="group" aria-label="Qué medir" className="flex flex-wrap gap-2">
        {metrics.map((m) => (
          <button
            key={m.key}
            type="button"
            aria-pressed={metric === m.key}
            onClick={() => setMetric(m.key)}
            className={chip}
          >
            {m.label}
          </button>
        ))}
      </div>
      <div role="group" aria-label="Periodo" className="flex flex-wrap gap-2">
        {PERIODS.map((p) => (
          <button
            key={p.label}
            type="button"
            aria-pressed={months === p.months}
            onClick={() => setMonths(p.months)}
            className={chip}
          >
            {p.label}
          </button>
        ))}
      </div>
      {metric === "repsAtWeight" && weights.length > 0 && (
        <label className="flex items-center gap-3 text-sm font-semibold">
          Peso
          <select
            value={atWeight}
            onChange={(event) => setAtWeight(Number(event.target.value))}
            className="input max-w-52 font-normal"
          >
            {weights.map((weight) => (
              <option key={weight} value={weight}>
                {weightName(weight)}
              </option>
            ))}
          </select>
        </label>
      )}
      {metric === "oneRm" && (
        <p className="rounded-xl bg-raised p-3 text-sm">
          <strong>Es una estimación, no una marca real:</strong> el peso que quizá podrías levantar
          una sola vez, calculado a partir de tus series de 10 repeticiones o menos.
        </p>
      )}

      <div ref={box} className="w-full" style={{ minHeight: HEIGHT }}>
        {list.length === 0 ? (
          <p className="flex items-center justify-center rounded-xl bg-raised p-6 text-center text-sm text-muted" style={{ height: HEIGHT }}>
            {points(sessions, loadType, metric, atWeight).length
              ? "No hay registros en este periodo. Prueba con «Todo»."
              : "Todavía no hay datos para este gráfico."}
          </p>
        ) : (
          width > 0 && (
            <div
              tabIndex={0}
              role="group"
              aria-label={`Gráfico: ${title}, ${list.length} ${list.length === 1 ? "registro" : "registros"}. Usa las flechas para recorrerlos.`}
              onKeyDown={onKey}
              className="rounded-lg focus-visible:outline-2 focus-visible:outline-accent"
            >
              <svg
                aria-hidden
                width={width}
                height={HEIGHT}
                onPointerDown={onPointer}
                onPointerMove={onPointer}
                className="block touch-pan-y select-none"
              >
                {marks.map((mark) => (
                  <g key={mark}>
                    <line x1={EDGE.left} x2={width - EDGE.right} y1={y(mark)} y2={y(mark)} className="stroke-line" />
                    <text x={EDGE.left - 6} y={y(mark) + 4} textAnchor="end" className="fill-muted text-xs tabular-nums">
                      {formatNumber(mark)}
                    </text>
                  </g>
                ))}
                {selected && (
                  <line
                    x1={x(times[index])}
                    x2={x(times[index])}
                    y1={EDGE.top}
                    y2={HEIGHT - EDGE.bottom}
                    className="stroke-muted"
                    strokeDasharray="3 3"
                  />
                )}
                {list.length > 1 && (
                  <polyline
                    points={list.map((p, i) => `${x(times[i])},${y(p.value)}`).join(" ")}
                    fill="none"
                    strokeWidth={2}
                    strokeLinejoin="round"
                    className="stroke-accent"
                  />
                )}
                {list.map((p, i) => (
                  <circle
                    key={p.sessionId}
                    cx={x(times[i])}
                    cy={y(p.value)}
                    r={i === index ? 7 : list.length > 60 ? 2.5 : 4.5}
                    strokeWidth={2}
                    className="fill-accent stroke-surface"
                  />
                ))}
                {last === first ? (
                  <text x={x(first)} y={HEIGHT - 8} textAnchor="middle" className="fill-muted text-xs">
                    {date(list[0].at)}
                  </text>
                ) : (
                  <>
                    <text x={EDGE.left} y={HEIGHT - 8} className="fill-muted text-xs">
                      {date(list[0].at)}
                    </text>
                    <text x={width - EDGE.right} y={HEIGHT - 8} textAnchor="end" className="fill-muted text-xs">
                      {date(list[list.length - 1].at)}
                    </text>
                  </>
                )}
              </svg>
            </div>
          )
        )}
      </div>

      {selected && width > 0 && (
        <div role="status" className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl bg-raised p-3">
          <p className="min-w-0 flex-1">
            <span className="block text-sm text-muted">{date(selected.at)}</span>
            <strong className="text-xl tabular-nums">{valueText(selected)}</strong>
            <span className="block text-sm text-muted">Serie: {describeSet(selected, loadType)}</span>
          </p>
          <Link href={`/entrenar/${selected.sessionId}`} className="btn text-sm">
            Ver entrenamiento
          </Link>
        </div>
      )}

      <p className="text-sm text-muted">
        {loadType === "assisted" && metric === "weight"
          ? "Aquí bajar es mejorar: necesitas menos ayuda. "
          : ""}
        Una bajada no significa que hayas perdido fuerza: cambian las repeticiones, el esfuerzo y el
        tipo de entrenamiento.
      </p>

      {list.length > 0 && width > 0 && (
        <details>
          <summary className="flex min-h-11 cursor-pointer items-center text-sm font-semibold">
            Ver los datos en una tabla
          </summary>
          <table className="w-full text-left text-sm tabular-nums">
            <thead className="text-muted">
              <tr>
                <th scope="col" className="py-1 font-semibold">Fecha</th>
                <th scope="col" className="py-1 font-semibold">{title}</th>
                <th scope="col" className="py-1 font-semibold">Serie</th>
              </tr>
            </thead>
            <tbody>
              {[...list].reverse().map((p) => (
                <tr key={p.sessionId} className="border-t border-line">
                  <td className="py-1 pr-2">{date(p.at)}</td>
                  <td className="py-1 pr-2">{valueText(p)}</td>
                  <td className="py-1">{describeSet(p, loadType)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </details>
      )}
    </div>
  );
}
