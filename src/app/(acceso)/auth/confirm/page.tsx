import Link from "next/link";
import { redirect } from "next/navigation";
import { confirmEmailLink } from "@/features/auth/actions";
import { EMAIL_RECOVERY_ENABLED } from "@/features/auth/recovery";

export const metadata = { title: "Confirmar acceso" };

/**
 * Destino de los enlaces de correo. Mostrar la página no consume el enlace (los
 * antivirus y filtros de correo los abren solos): hace falta pulsar el botón.
 *
 * Solo se acepta `code` (PKCE): funciona únicamente en el navegador que pidió la
 * recuperación, así que un enlace de otra persona no puede iniciar su sesión aquí.
 */
export default async function ConfirmPage({
  searchParams,
}: {
  searchParams: Promise<{ code?: string }>;
}) {
  const { code } = await searchParams;
  if (!EMAIL_RECOVERY_ENABLED || !code) redirect("/login?error=enlace");

  return (
    <>
      <header>
        <h1 className="text-2xl font-bold">Recuperar contraseña</h1>
        <p className="mt-2 text-muted">Pulsa el botón para elegir una contraseña nueva.</p>
      </header>
      <form action={confirmEmailLink} className="flex flex-col">
        <input type="hidden" name="code" value={code} />
        <button type="submit" className="h-12 rounded-lg bg-accent font-semibold text-accent-text">
          Continuar
        </button>
      </form>
      <Link href="/login" className="py-2 text-center text-sm text-muted underline">
        Cancelar
      </Link>
    </>
  );
}
