import { cookies } from "next/headers";
import Link from "next/link";
import { ActionButton, PageHeader } from "@/components/ui";
import { setTheme } from "@/features/profile/actions";
import { ScreenSetting } from "@/features/profile/screen-setting";
import { ProfileForm } from "@/features/profile/profile-form";
import { LogoutForm } from "@/features/workouts/pending";
import { THEME_COOKIE } from "@/lib/theme";
import { must, userDb } from "@/lib/user-db";
import { OwnerField } from "@/features/auth/account-guard";

export const metadata = { title: "Perfil" };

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
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <ProfileForm displayName={profile.display_name} />
        <div className="flex flex-col gap-3">
          <ScreenSetting key={user.id} userId={user.id} />
          <form action={setTheme} className="flex flex-col">
            <OwnerField />
            <input type="hidden" name="theme" value={light ? "dark" : "light"} />
            <ActionButton>{light ? "Usar modo oscuro" : "Usar modo claro"}</ActionButton>
          </form>
          <Link href="/cambiar-contrasena" className="btn">
            Cambiar contraseña
          </Link>
          <LogoutForm userId={user.id} />
          <Link href="/perfil/eliminar-cuenta" className="py-2 text-center text-sm text-muted underline">
            Eliminar cuenta
          </Link>
        </div>
      </div>
    </>
  );
}
