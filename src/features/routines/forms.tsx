"use client";

import { useActionState, useState } from "react";
import { Feedback, Field, SubmitButton } from "@/components/form";
import { createRoutine, updateExercise, updateRoutine } from "./actions";
import type { RoutineExercise } from "./data";
import { OwnerField } from "@/features/auth/account-guard";

export function NewRoutineForm({ id }: { id: string }) {
  const [state, action, pending] = useActionState(createRoutine, {});
  const [name, setName] = useState("");
  return (
    <form action={action} className="card flex flex-col gap-3 p-4">
      <OwnerField />
      <input type="hidden" name="id" value={id} />
      <Field
        label="Nueva rutina"
        name="name"
        placeholder="Por ejemplo, Torso y pierna"
        value={name}
        onChange={(event) => setName(event.target.value)}
        maxLength={80}
        required
      />
      <Feedback {...state} />
      <SubmitButton pending={pending}>Crear rutina</SubmitButton>
    </form>
  );
}

export function RoutineForm({
  id,
  name,
  notes,
  updatedAt,
}: {
  id: string;
  name: string;
  notes: string;
  updatedAt: string;
}) {
  const [state, action, pending] = useActionState(updateRoutine, {});
  const [values, setValues] = useState({ name, notes });
  return (
    <form action={action} className="flex flex-col gap-3">
      <OwnerField />
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="updated_at" value={updatedAt} />
      <Field
        label="Nombre"
        name="name"
        value={values.name}
        onChange={(event) => setValues({ ...values, name: event.target.value })}
        maxLength={80}
        required
      />
      <label className="flex flex-col gap-2 text-sm font-medium">
        Notas
        <textarea
          name="notes"
          value={values.notes}
          onChange={(event) => setValues({ ...values, notes: event.target.value })}
          maxLength={2000}
          rows={3}
          className="input"
        />
      </label>
      <Feedback {...state} />
      <SubmitButton pending={pending}>Guardar cambios</SubmitButton>
    </form>
  );
}

const text = (value: number | null) => (value === null ? "" : String(value).replace(".", ","));

export function TargetForm({ routineId, item }: { routineId: string; item: RoutineExercise }) {
  const [state, action, pending] = useActionState(updateExercise, {});
  const [values, setValues] = useState({
    target_sets: text(item.target_sets),
    target_reps_min: text(item.target_reps_min),
    target_reps_max: text(item.target_reps_max),
    target_weight_kg: text(item.target_weight_kg),
    rest_seconds: text(item.rest_seconds),
    target_rir: text(item.target_rir),
    target_rpe: text(item.target_rpe),
    notes: item.notes,
  });
  const field = (name: Exclude<keyof typeof values, "notes">, label: string, decimal = false) => (
    <Field
      label={label}
      name={name}
      inputMode={decimal ? "decimal" : "numeric"}
      value={values[name]}
      onChange={(event) => setValues({ ...values, [name]: event.target.value })}
    />
  );

  return (
    <form action={action} className="flex flex-col gap-4">
      <OwnerField />
      <input type="hidden" name="routine_id" value={routineId} />
      <input type="hidden" name="id" value={item.id} />
      <input type="hidden" name="updated_at" value={item.updated_at} />
      {field("target_sets", "Series")}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {field("target_reps_min", "Repeticiones mín.")}
        {field("target_reps_max", "Repeticiones máx.")}
        {field("target_weight_kg", "Peso (kg, opcional)", true)}
        {field("rest_seconds", "Descanso (segundos)")}
        {field("target_rir", "RIR (opcional)", true)}
        {field("target_rpe", "RPE (opcional)", true)}
      </div>
      <p className="text-sm text-muted">
        RIR: repeticiones que te quedarían en reserva. RPE: esfuerzo percibido del 1 al 10.
      </p>
      <label className="flex flex-col gap-2 text-sm font-medium">
        Notas
        <textarea
          name="notes"
          value={values.notes}
          onChange={(event) => setValues({ ...values, notes: event.target.value })}
          maxLength={2000}
          rows={3}
          className="input"
        />
      </label>
      <Feedback {...state} />
      <SubmitButton pending={pending}>Guardar</SubmitButton>
    </form>
  );
}
