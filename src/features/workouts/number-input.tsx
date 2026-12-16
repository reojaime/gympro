"use client";

import { useId, useState } from "react";
import { formatNumber, parseNumber, typedNumber } from "./records";

/**
 * En el móvil, el teclado cubre media pantalla: tras abrirse, si el campo queda tapado
 * por el teclado, por la cabecera fija o por el descanso, se desplaza lo justo para verlo.
 * En el ordenador (puntero fino) no hace nada.
 */
// Posición de la página antes de abrir el teclado: al cerrarlo se vuelve a ella.
let scrollOrigin: number | null = null;

function editing() {
  const active = document.activeElement;
  return active instanceof HTMLInputElement && active.type !== "checkbox" ||
    active instanceof HTMLTextAreaElement;
}

function restoreScroll() {
  if (!window.matchMedia("(pointer: coarse)").matches) return;
  window.setTimeout(() => {
    // Si se pasa a otro campo, el teclado sigue abierto: se conserva el origen.
    if (editing() || scrollOrigin === null) return;
    const origin = scrollOrigin;
    scrollOrigin = null;
    if (Math.abs(window.scrollY - origin) > 2) window.scrollTo({ top: origin, behavior: "auto" });
  }, 250);
}

function keepVisible(field: HTMLElement) {
  if (!window.matchMedia("(pointer: coarse)").matches) return;
  window.setTimeout(() => {
    if (document.activeElement !== field) return;
    const viewport = window.visualViewport;
    const height = viewport?.height ?? window.innerHeight;
    const header = document.querySelector("header.board")?.getBoundingClientRect().bottom ?? 0;
    const rect = field.getBoundingClientRect();
    const margin = 96; // la barra de descanso y un respiro
    if (rect.top < header + 8) window.scrollBy({ top: rect.top - header - 16 });
    else if (rect.bottom > height - margin) window.scrollBy({ top: rect.bottom - height + margin });
  }, 300);
}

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
  big = false,
  id,
  onEnter,
}: {
  /** Campo grande de las filas de serie: más alto y con cifra grande. */
  big?: boolean;
  id?: string;
  /** Intro: pasa al siguiente campo (el valor se envía al salir de este). */
  onEnter?: () => void;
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
        // Mantener visibles los tres decimales en filas estrechas sin reducir la zona táctil.
        style={big && text.length >= 6 ? { paddingInline: 2, fontSize: "1rem" } : undefined}
        enterKeyHint={onEnter ? "next" : "done"}
        id={id}
        aria-label={label}
        aria-invalid={parse(text) === undefined}
        aria-describedby={problem ? problemId : undefined}
        placeholder={placeholder}
        value={text}
        onFocus={(event) => {
          setBefore(value);
          setProblem("");
          event.target.select();
          if (scrollOrigin === null) scrollOrigin = window.scrollY;
          keepVisible(event.target);
        }}
        onKeyDown={(event) => {
          if (event.key === "Enter" && onEnter) {
            event.preventDefault();
            onEnter();
          }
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
          restoreScroll();
        }}
        className={`input min-w-0 px-1 text-center font-semibold tabular-nums aria-invalid:border-danger ${
          big ? "h-11 text-lg min-[360px]:text-xl" : "text-lg"
        } ${className}`}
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
