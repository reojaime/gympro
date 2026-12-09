import Link from "next/link";
import { NewPasswordForm } from "@/features/auth/new-password-form";
import { requireUser } from "@/features/auth/session";

export default async function NewPasswordPage() {
  await requireUser();

  return (
    <>
      <h1 className="text-2xl font-bold">Nueva contraseña</h1>
      <NewPasswordForm />
      <Link href="/inicio" className="py-2 text-center text-sm text-muted underline">
        Volver al inicio
      </Link>
    </>
  );
}
