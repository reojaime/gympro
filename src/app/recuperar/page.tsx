import Link from "next/link";
import { RecoveryForm } from "@/features/auth/recovery-form";

export default function RecoveryPage() {
  return (
    <>
      <header>
        <h1 className="text-2xl font-bold">Recuperar contraseña</h1>
        <p className="mt-2 text-muted">
          Te enviaremos un enlace. Ábrelo en este mismo navegador.
        </p>
      </header>
      <RecoveryForm />
      <Link href="/login" className="py-2 text-center text-sm text-muted underline">
        Volver
      </Link>
    </>
  );
}
