"use client";

import { useActionState } from "react";
import { Feedback, Field, SubmitButton } from "@/components/form";
import { updatePassword } from "./actions";
import { MIN_PASSWORD_LENGTH } from "./validation";

export function NewPasswordForm() {
  const [state, action, pending] = useActionState(updatePassword, {});

  return (
    <form action={action} className="flex flex-col gap-4">
      <Field
        label="Contraseña nueva"
        name="password"
        type="password"
        autoComplete="new-password"
        minLength={MIN_PASSWORD_LENGTH}
        required
      />
      <Field
        label="Repite la contraseña"
        name="confirmation"
        type="password"
        autoComplete="new-password"
        required
      />
      <Feedback {...state} />
      <SubmitButton pending={pending}>Guardar contraseña</SubmitButton>
    </form>
  );
}
