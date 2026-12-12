"use client";

import { useActionState } from "react";
import { Feedback, Field } from "@/components/form";
import { deleteAccount } from "./actions";
import { OwnerField } from "@/features/auth/account-guard";

export function DeleteAccountForm() {
  const [state, action, pending] = useActionState(deleteAccount, {});

  return (
    // Aquí no se borra nada del dispositivo: si el intento falla, no se pierde nada.
    // Se limpia en la pantalla de acceso, cuando el servidor ya ha eliminado la cuenta.
    <form action={action} className="flex flex-col gap-4">
      <OwnerField />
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
