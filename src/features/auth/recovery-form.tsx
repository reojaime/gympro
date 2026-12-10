"use client";

import { useActionState } from "react";
import { Feedback, Field, SubmitButton } from "@/components/form";
import { requestPasswordReset } from "./actions";

export function RecoveryForm() {
  const [state, action, pending] = useActionState(requestPasswordReset, {});

  return (
    <form action={action} className="flex flex-col gap-4">
      <Field
        label="Correo"
        name="email"
        type="email"
        autoComplete="email"
        defaultValue={state.email}
        required
      />
      <Feedback {...state} />
      <SubmitButton pending={pending}>Enviar enlace</SubmitButton>
    </form>
  );
}
