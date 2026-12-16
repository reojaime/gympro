"use client";

import { useActionState, useState } from "react";
import { Feedback, Field, SubmitButton } from "@/components/form";
import { saveExercise } from "./actions";
import { EQUIPMENT, LOAD_TYPES, MUSCLES, type Exercise } from "./catalog";
import { OwnerField } from "@/features/auth/account-guard";

type Values = Pick<
  Exercise,
  "name" | "primary_muscle" | "secondary_muscles" | "equipment" | "load_type"
>;

function Select({
  label,
  name,
  options,
  value,
  onChange,
}: {
  label: string;
  name: string;
  options: Record<string, string>;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="flex flex-col gap-2 text-sm font-medium">
      {label}
      <select
        name={name}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        required
        className="input"
      >
        <option value="" disabled>
          Elige una opción
        </option>
        {Object.entries(options).map(([key, text]) => (
          <option key={key} value={key}>
            {text}
          </option>
        ))}
      </select>
    </label>
  );
}

export function ExerciseForm({
  id,
  mode,
  initial,
}: {
  id: string;
  mode: "new" | "edit";
  initial?: Values;
}) {
  const [state, action, pending] = useActionState(saveExercise, {});
  // Controlados: React vacía los formularios tras enviarlos y no queremos perderlos si falla.
  const [name, setName] = useState(initial?.name ?? "");
  const [muscle, setMuscle] = useState<string>(initial?.primary_muscle ?? "");
  const [equipment, setEquipment] = useState<string>(initial?.equipment ?? "");
  const [loadType, setLoadType] = useState<string>(initial?.load_type ?? "external");
  const [secondary, setSecondary] = useState<string[]>(initial?.secondary_muscles ?? []);

  return (
    <form action={action} className="flex flex-col gap-4">
      <OwnerField />
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="mode" value={mode} />
      <Field
        label="Nombre"
        name="name"
        value={name}
        onChange={(event) => setName(event.target.value)}
        maxLength={80}
        required
      />
      <Select label="Músculo principal" name="primary_muscle" options={MUSCLES} value={muscle} onChange={setMuscle} />
      <Select label="Equipamiento" name="equipment" options={EQUIPMENT} value={equipment} onChange={setEquipment} />
      <Select label="Cómo se cuenta el peso" name="load_type" options={LOAD_TYPES} value={loadType} onChange={setLoadType} />
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-sm font-medium">Músculos secundarios (opcional)</legend>
        <div className="flex flex-wrap gap-2">
          {Object.entries(MUSCLES)
            .filter(([key]) => key !== muscle)
            .map(([key, label]) => (
              <label
                key={key}
                className="flex min-h-10 items-center rounded-full border border-line px-3 text-sm has-checked:border-accent-ink has-checked:bg-accent has-checked:text-accent-text has-focus-visible:outline-2 has-focus-visible:outline-accent-ink"
              >
                <input
                  type="checkbox"
                  name="secondary_muscles"
                  value={key}
                  checked={secondary.includes(key)}
                  onChange={(event) =>
                    setSecondary(
                      event.target.checked
                        ? [...secondary, key]
                        : secondary.filter((item) => item !== key),
                    )
                  }
                  className="sr-only"
                />
                {label}
              </label>
            ))}
        </div>
      </fieldset>
      <Feedback {...state} />
      <SubmitButton pending={pending}>Guardar ejercicio</SubmitButton>
    </form>
  );
}
