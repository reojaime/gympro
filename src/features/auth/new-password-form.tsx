"use client";

import { useActionState } from "react";
import { Feedback, Field, SubmitButton } from "@/components/form";
import { changePassword, resetPassword } from "./actions";
import { MIN_PASSWORD_LENGTH } from "./validation";
import { OwnerField } from "@/features/auth/account-guard";

export function NewPasswordForm({ mode }: { mode: "reset" | "change" }) {
  const [state, action, pending] = useActionState(
    mode === "reset" ? resetPassword : changePassword,
    {},
  );

  return (
    <form action={action} className="flex flex-col gap-4">
      <OwnerField />
      {mode === "change" && (
        <Field
          label="Contraseña actual"
          name="current"
          type="password"
          autoComplete="current-password"
          required
        />
      )}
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
