import Link from "next/link";
import { redirect } from "next/navigation";
import { confirmEmailLink } from "@/features/auth/actions";

/**
 * Destino de los enlaces de correo. Mostrar la página no consume el enlace (los
 * antivirus y filtros de correo los abren solos): hace falta pulsar el botón.
 */
export default async function ConfirmPage({
  searchParams,
}: {
  searchParams: Promise<{ code?: string; token_hash?: string; type?: string }>;
}) {
  const { code, token_hash: tokenHash, type } = await searchParams;
  if (!code && !tokenHash) redirect("/login?error=enlace");

  return (
    <>
      <header>
        <h1 className="text-2xl font-bold">Recuperar contraseña</h1>
        <p className="mt-2 text-muted">Pulsa el botón para elegir una contraseña nueva.</p>
      </header>
      <form action={confirmEmailLink} className="flex flex-col">
        <input type="hidden" name="code" value={code ?? ""} />
        <input type="hidden" name="token_hash" value={tokenHash ?? ""} />
        <input type="hidden" name="type" value={type ?? ""} />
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
