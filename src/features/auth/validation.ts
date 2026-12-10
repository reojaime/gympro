import { z } from "zod";

export const MIN_PASSWORD_LENGTH = 12;

const email = z.string().trim().toLowerCase().pipe(z.email("Escribe un correo válido."));

export const loginSchema = z.object({
  email,
  password: z.string().min(1, "Escribe tu contraseña.").max(200, "Contraseña demasiado larga."),
});

export const recoverySchema = z.object({ email });

export const newPasswordSchema = z
  .object({
    password: z
      .string()
      .min(MIN_PASSWORD_LENGTH, `Usa al menos ${MIN_PASSWORD_LENGTH} caracteres.`)
      // Supabase (bcrypt) solo admite 72 bytes.
      .refine((value) => new TextEncoder().encode(value).length <= 72, "Contraseña demasiado larga."),
    confirmation: z.string(),
  })
  .refine((data) => data.password === data.confirmation, {
    message: "Las contraseñas no coinciden.",
    path: ["confirmation"],
  });
