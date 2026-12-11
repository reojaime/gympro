"use client";

import { Pencil, Plus } from "lucide-react";
import { useRef, useState, type FormEvent } from "react";
import { saveSetup } from "@/features/exercises/actions";
import { SETUP_MAX } from "@/features/exercises/catalog";

/**
 * Cómo le gusta la máquina a la persona, debajo del nombre del ejercicio. Sin nada
 * guardado, solo se ofrece añadirlo donde suele hacer falta (máquinas y poleas).
 */
export function MachineSetup({
  userId,
  exerciseId,
  name,
  setup,
  offer,
  editing,
  onEditing,
  onSaved,
}: {
  userId: string;
  exerciseId: string;
  name: string;
  setup: string;
  offer: boolean;
  editing: boolean;
  onEditing: (editing: boolean) => void;
  onSaved: (setup: string) => void;
}) {
  const trigger = useRef<HTMLButtonElement>(null);
  const toggle = () => onEditing(!editing);
  /** Al cerrar, el foco vuelve al botón que abre el formulario. */
  const close = () => {
    onEditing(false);
    window.setTimeout(() => trigger.current?.focus(), 0);
  };

  return (
    <>
      {setup ? (
        <button
          ref={trigger}
          type="button"
          onClick={toggle}
          aria-expanded={editing}
          aria-label={`Mi configuración de ${name}: ${setup}. Cambiar`}
          className="flex min-h-12 w-full items-center gap-3 rounded-xl bg-raised px-3 py-1.5 text-left"
        >
          <span className="min-w-0 flex-1">
            <span className="block text-xs font-semibold text-muted">Mi configuración</span>
            <span className="block font-bold break-words">{setup}</span>
          </span>
          <Pencil aria-hidden size={18} className="shrink-0 text-muted" />
        </button>
      ) : (
        offer && (
          <button
            ref={trigger}
            type="button"
            onClick={toggle}
            aria-expanded={editing}
            aria-label={`Añadir mi configuración de ${name}`}
            className="flex min-h-12 items-center gap-1.5 self-start text-sm text-muted"
          >
            <Plus aria-hidden size={16} />
            Ajuste de la máquina
          </button>
        )
      )}
      {editing && (
        <Editor
          userId={userId}
          exerciseId={exerciseId}
          initial={setup}
          onClose={close}
          onSaved={(saved) => {
            onSaved(saved);
            close();
          }}
        />
      )}
    </>
  );
}

function Editor({
  userId,
  exerciseId,
  initial,
  onClose,
  onSaved,
}: {
  userId: string;
  exerciseId: string;
  initial: string;
  onClose: () => void;
  onSaved: (setup: string) => void;
}) {
  const [text, setText] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const save = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const result = await saveSetup(userId, exerciseId, text);
      if (result.ok) return onSaved(result.setup);
      setError(result.message);
    } catch {
      setError("Sin conexión: no se ha guardado. Tu texto sigue aquí: guárdalo cuando tengas Internet.");
    }
    setBusy(false);
  };

  return (
    <form
      onSubmit={(event) => void save(event)}
      onKeyDown={(event) => event.key === "Escape" && !busy && onClose()}
      className="flex flex-col gap-2 rounded-xl bg-raised p-3"
    >
      <label className="flex flex-col gap-1 text-xs font-semibold">
        Cómo te gusta la máquina
        <input
          type="text"
          autoFocus
          value={text}
          // Mientras se guarda no cambia: lo que se ve es lo que se está enviando.
          readOnly={busy}
          maxLength={SETUP_MAX}
          placeholder="Polea 8, asiento 4"
          onChange={(e) => setText(e.target.value)}
          className="input text-base font-normal"
        />
      </label>
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
      <div className="grid grid-cols-2 gap-2">
        <button type="button" disabled={busy} onClick={onClose} className="btn">
          Cancelar
        </button>
        <button type="submit" disabled={busy} className="btn btn-primary">
          {busy ? "Guardando…" : "Guardar"}
        </button>
      </div>
    </form>
  );
}
