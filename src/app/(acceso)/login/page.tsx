import Link from "next/link";
import { redirect } from "next/navigation";
import { LoginForm } from "@/features/auth/login-form";
import { getUser } from "@/features/auth/session";
import { getSupabaseEnv } from "@/lib/env";

export const dynamic = "force-dynamic";

const NOTICES: Record<string, string> = {
  eliminada: "Tu cuenta y tus datos se han eliminado.",
  cambiada: "Contraseña actualizada. Entra con la nueva.",
  "cambiada-sin-cierre":
    "Contraseña actualizada, pero no se pudieron cerrar otras sesiones abiertas.",
  "salida-local":
    "Sesión cerrada en este dispositivo. No se pudo confirmar con el servidor.",
};

export const metadata = { title: "Entrar" };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; aviso?: string }>;
}) {
  if (await getUser()) redirect("/inicio");
  const { error, aviso } = await searchParams;
  const notice = aviso && Object.hasOwn(NOTICES, aviso) ? NOTICES[aviso] : null;

  return (
    <>
      <header>
        <h1 className="text-4xl font-black tracking-tight">
          GYM<span className="text-accent">PRO</span>
        </h1>
        <p className="mt-2 text-muted">Entra para ver tus entrenamientos.</p>
      </header>
      {!getSupabaseEnv() && (
        <p role="alert" className="rounded-lg border border-line bg-surface p-3 text-sm">
          Falta conectar Supabase. Sigue los pasos del archivo README.md.
        </p>
      )}
      {notice && (
        <p role="status" className="text-sm text-accent">
          {notice}
        </p>
      )}
      {error === "enlace" && (
        <p role="alert" className="text-sm text-danger">
          El enlace no es válido o ha caducado. Pide uno nuevo.
        </p>
      )}
      <LoginForm />
      <Link href="/recuperar" className="py-2 text-center text-sm text-muted underline">
        He olvidado mi contraseña
      </Link>
    </>
  );
}
