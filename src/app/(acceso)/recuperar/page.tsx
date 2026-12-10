import Link from "next/link";
import { EMAIL_RECOVERY_ENABLED } from "@/features/auth/recovery";
import { RecoveryForm } from "@/features/auth/recovery-form";

export const metadata = { title: "Recuperar contraseña" };

export default function RecoveryPage() {
  return (
    <>
      <header>
        <h1 className="text-2xl font-bold">Recuperar contraseña</h1>
        <p className="mt-2 text-muted">
          {EMAIL_RECOVERY_ENABLED
            ? "Te enviaremos un enlace. Ábrelo en este mismo navegador."
            : "Pide al administrador de GYMPRO que te ponga una contraseña temporal. Después cámbiala al entrar."}
        </p>
      </header>
      {EMAIL_RECOVERY_ENABLED && <RecoveryForm />}
      <Link href="/login" className="py-2 text-center text-sm text-muted underline">
        Volver
      </Link>
    </>
  );
}
