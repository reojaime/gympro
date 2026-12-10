import Link from "next/link";
import { NewPasswordForm } from "@/features/auth/new-password-form";
import { requireUser } from "@/features/auth/session";

export const metadata = { title: "Cambiar contraseña" };

export default async function ChangePasswordPage() {
  await requireUser();

  return (
    <>
      <h1 className="text-2xl font-bold">Cambiar contraseña</h1>
      <NewPasswordForm mode="change" />
      <Link href="/inicio" className="py-2 text-center text-sm text-muted underline">
        Volver al inicio
      </Link>
    </>
  );
}
