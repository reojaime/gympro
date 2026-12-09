import { cookies } from "next/headers";
import Link from "next/link";
import { ActionButton, PageHeader } from "@/components/ui";
import { setTheme } from "@/features/profile/actions";
import { ProfileForm } from "@/features/profile/profile-form";
import { THEME_COOKIE } from "@/lib/theme";
import { must, userDb } from "@/lib/user-db";

export default async function ProfilePage() {
  const { supabase, user } = await userDb();
  const profile = must(
    await supabase.from("profiles").select("display_name").eq("id", user.id).single(),
  )!;
  const light = (await cookies()).get(THEME_COOKIE)?.value === "light";

  return (
    <>
      <PageHeader title="Perfil">
        <span className="break-all">{user.email}</span>
      </PageHeader>
      <ProfileForm displayName={profile.display_name} />
      <form action={setTheme} className="flex flex-col">
        <input type="hidden" name="theme" value={light ? "dark" : "light"} />
        <ActionButton>{light ? "Usar modo oscuro" : "Usar modo claro"}</ActionButton>
      </form>
      <Link href="/cambiar-contrasena" className="btn">
        Cambiar contraseña
      </Link>
      <form action="/auth/logout" method="post" className="flex flex-col">
        <button type="submit" className="btn">
          Cerrar sesión
        </button>
      </form>
    </>
  );
}
