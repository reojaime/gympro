import { NewPasswordForm } from "@/features/auth/new-password-form";
import { requireRecovery } from "@/features/auth/session";

export const metadata = { title: "Nueva contraseña" };

export default async function NewPasswordPage() {
  await requireRecovery();

  return (
    <>
      <header>
        <h1 className="text-2xl font-bold">Nueva contraseña</h1>
        <p className="mt-2 text-muted">Al guardarla tendrás que volver a entrar.</p>
      </header>
      <NewPasswordForm mode="reset" />
    </>
  );
}
