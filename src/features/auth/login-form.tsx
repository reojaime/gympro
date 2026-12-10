"use client";

import { useActionState } from "react";
import { Feedback, Field, SubmitButton } from "@/components/form";
import { signIn } from "./actions";

export function LoginForm() {
  const [state, action, pending] = useActionState(signIn, {});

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
      <Field
        label="Contraseña"
        name="password"
        type="password"
        autoComplete="current-password"
        required
      />
      <Feedback {...state} />
      <SubmitButton pending={pending}>Entrar</SubmitButton>
    </form>
  );
}
