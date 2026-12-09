import Link from "next/link";
import { signOut } from "@/features/auth/actions";
import { requireUser } from "@/features/auth/session";

export default async function HomePage() {
  const user = await requireUser();

  return (
    <>
      <header>
        <h1 className="text-2xl font-bold">Sesión iniciada</h1>
        <p className="mt-2 break-all text-muted">{user.email}</p>
      </header>
      <p className="text-muted">Las rutinas y los entrenamientos llegarán en las próximas fases.</p>
      <Link
        href="/actualizar-contrasena"
        className="flex h-12 items-center justify-center rounded-lg border border-line"
      >
        Cambiar contraseña
      </Link>
      <form action={signOut} className="flex flex-col">
        <button type="submit" className="h-12 rounded-lg border border-line">
          Cerrar sesión
        </button>
      </form>
    </>
  );
}
