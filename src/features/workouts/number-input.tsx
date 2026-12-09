"use client";

import { useState } from "react";
import { formatNumber, parseNumber } from "./records";

/** Campo numérico con teclado de móvil que admite coma o punto. Vacío = null. */
export function NumberInput({
  value,
  onValue,
  label,
  whole = false,
  min = 0,
  max = 1000,
  placeholder,
  className = "",
}: {
  value: number | null;
  onValue: (value: number | null) => void;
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

  // El valor cambió desde fuera (copiar anterior, otro dispositivo).
  if (value !== seen) {
    setSeen(value);
    if (parse(text) !== value) setText(format(value));
  }

  return (
    <input
      type="text"
      inputMode={whole ? "numeric" : "decimal"}
      autoComplete="off"
      enterKeyHint="done"
      aria-label={label}
      aria-invalid={parse(text) === undefined}
      placeholder={placeholder}
      value={text}
      onFocus={(event) => event.target.select()}
      onChange={(event) => {
        setText(event.target.value);
        const parsed = parse(event.target.value);
        if (parsed !== undefined) onValue(parsed);
      }}
      onBlur={() => setText(format(value))}
      className={`input min-w-0 px-1 text-center text-lg font-semibold tabular-nums aria-invalid:border-danger ${className}`}
    />
  );
}
