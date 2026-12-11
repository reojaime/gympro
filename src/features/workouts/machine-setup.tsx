"use client";

import { SlidersHorizontal } from "lucide-react";
import { useState, type FormEvent } from "react";
import { saveSetup } from "@/features/exercises/actions";
import { SETUP_MAX } from "@/features/exercises/catalog";

/** El nombre del ejercicio y, al lado, cómo le gusta la máquina a la persona. */
export function MachineSetup({
  userId,
  exerciseId,
  name,
  setup,
  onSaved,
}: {
  userId: string;
  exerciseId: string;
  name: string;
  setup: string;
  onSaved: (setup: string) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(setup);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const save = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const result = await saveSetup(userId, exerciseId, text);
      if (!result.ok) {
        setError(result.message);
        return;
      }
      onSaved(result.setup);
      setEditing(false);
    } catch {
      setError("Sin conexión: no se ha guardado. Inténtalo cuando tengas Internet.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 pb-0.5">
        <h2 className="min-w-0 text-lg leading-tight font-bold break-words">{name}</h2>
        <button
          type="button"
          onClick={() => {
            setText(setup);
            setError("");
            setEditing(!editing);
          }}
          aria-expanded={editing}
          aria-label={setup ? `Ajustes de ${name}: ${setup}. Cambiar` : `Añadir ajustes de ${name}`}
          className={`flex min-h-9 max-w-full items-center gap-1.5 rounded-full border px-3 py-1 text-left text-sm break-words ${
            setup ? "border-accent font-bold text-accent" : "border-line text-muted"
          }`}
        >
          <SlidersHorizontal aria-hidden size={14} className="shrink-0" />
          <span className="min-w-0">{setup || "Ajustes"}</span>
        </button>
      </div>
      {editing && (
        <form onSubmit={(event) => void save(event)} className="my-1 flex flex-col gap-2 rounded-xl bg-raised p-3">
          <label className="flex flex-col gap-1 text-xs font-semibold">
            Cómo te gusta la máquina
            <input
              type="text"
              autoFocus
              value={text}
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
            <button type="button" onClick={() => setEditing(false)} className="btn">
              Cancelar
            </button>
            <button type="submit" disabled={busy} className="btn btn-primary">
              {busy ? "Guardando…" : "Guardar"}
            </button>
          </div>
        </form>
      )}
    </>
  );
}
