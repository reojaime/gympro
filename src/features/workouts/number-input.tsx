"use client";

import { useId, useState } from "react";
import { formatNumber, parseNumber, typedNumber } from "./records";

/** Campo numérico con teclado de móvil que admite coma o punto. Vacío = null. */
export function NumberInput({
  value,
  onValue,
  hold,
  label,
  whole = false,
  min = 0,
  max = 1000,
  placeholder,
  className = "",
}: {
  value: number | null;
  onValue: (value: number | null) => void;
  /** Valores que no se mandan mientras se escribe, solo al salir del campo. */
  hold?: (value: number | null) => boolean;
  label: string;
  whole?: boolean;
  min?: number;
  max?: number;
  placeholder?: string;
  className?: string;
}) {
  const format = (n: number | null) => (n === null ? "" : formatNumber(n));
  const parse = (text: string) => parseNumber(text, { whole, min, max });
  const [text, setText] = useState(format(value));
  const [seen, setSeen] = useState(value);
  // Lo que había al entrar en el campo: es lo que se conserva si lo escrito no vale.
  const [before, setBefore] = useState(value);
  const [problem, setProblem] = useState("");
  const problemId = useId();

  // El valor cambió desde fuera (copiar anterior, otro dispositivo). Mientras lo
  // escrito no valga, no se toca: la persona aún lo está corrigiendo.
  if (value !== seen) {
    setSeen(value);
    const typed = parse(text);
    if (typed !== undefined && typed !== value) {
      setText(format(value));
      setProblem("");
    }
  }

  return (
    <span className="relative block min-w-0">
      <input
        type="text"
        inputMode={whole ? "numeric" : "decimal"}
        autoComplete="off"
        enterKeyHint="done"
        aria-label={label}
        aria-invalid={parse(text) === undefined}
        aria-describedby={problem ? problemId : undefined}
        placeholder={placeholder}
        value={text}
        onFocus={(event) => {
          setBefore(value);
          setProblem("");
          event.target.select();
        }}
        onChange={(event) => {
          setText(event.target.value);
          const next = typedNumber(event.target.value, before, { whole, min, max });
          setProblem(next.problem);
          if (next.value !== value && !hold?.(next.value)) onValue(next.value);
        }}
        onBlur={() => {
          // Al salir se manda lo que se hubiera retenido; lo que no vale se deshace.
          const typed = parse(text);
          if (typed !== undefined && typed !== value) onValue(typed);
          setText(format(typed === undefined ? value : typed));
          setProblem("");
        }}
        className={`input min-w-0 px-1 text-center text-lg font-semibold tabular-nums aria-invalid:border-danger ${className}`}
      />
      {problem && (
        <span
          id={problemId}
          role="alert"
          className="pointer-events-none absolute top-full right-0 z-[6] mt-1 w-max max-w-56 rounded-lg border border-danger bg-surface px-2 py-1 text-left text-xs font-semibold text-danger shadow-lg"
        >
          {problem}
        </span>
      )}
    </span>
  );
}
