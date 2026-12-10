"use client";

import { useActionState } from "react";
import { Feedback, Field } from "@/components/form";
import { clearSnapshot } from "@/features/offline/snapshot";
import { deleteAccount } from "./actions";

export function DeleteAccountForm() {
  const [state, action, pending] = useActionState(deleteAccount, {});

  return (
    // La copia sin conexión no debe sobrevivir. Lo pendiente se borra solo si el
    // servidor confirma la eliminación (en la pantalla de acceso).
    <form action={action} onSubmit={() => clearSnapshot()} className="flex flex-col gap-4">
      <Field
        label="Contraseña actual"
        name="password"
        type="password"
        autoComplete="current-password"
        required
      />
      <label className="flex min-h-11 items-center gap-3 text-sm font-medium">
        <input type="checkbox" name="confirm" value="si" required className="size-5 shrink-0" />
        Entiendo que se borra todo y que no se puede deshacer.
      </label>
      <Feedback {...state} />
      <button type="submit" disabled={pending} className="btn border-danger text-danger">
        {pending ? "Un momento…" : "Eliminar mi cuenta"}
      </button>
    </form>
  );
}
