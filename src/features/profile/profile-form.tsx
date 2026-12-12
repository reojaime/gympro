"use client";

import { useActionState, useState } from "react";
import { Feedback, Field, SubmitButton } from "@/components/form";
import { saveProfile } from "./actions";
import { OwnerField } from "@/features/auth/account-guard";

export function ProfileForm({ displayName }: { displayName: string }) {
  const [state, action, pending] = useActionState(saveProfile, {});
  const [name, setName] = useState(displayName);
  return (
    <form action={action} className="card flex flex-col gap-3 p-4">
      <OwnerField />
      <Field
        label="Tu nombre"
        name="display_name"
        autoComplete="name"
        value={name}
        onChange={(event) => setName(event.target.value)}
        maxLength={60}
      />
      <Feedback {...state} />
      <SubmitButton pending={pending}>Guardar</SubmitButton>
    </form>
  );
}
