import Link from "next/link";
import { PageHeader } from "@/components/ui";
import { DeleteAccountForm } from "@/features/auth/delete-account-form";
import { requireUser } from "@/features/auth/session";

export const metadata = { title: "Eliminar cuenta" };

export default async function DeleteAccountPage() {
  const user = await requireUser();

  return (
    <>
      <PageHeader title="Eliminar cuenta">
        <span className="break-all">{user.email}</span>
      </PageHeader>
      <div className="flex max-w-xl flex-col gap-5">
        <div className="card flex flex-col gap-2 border-danger p-4">
          <p className="font-semibold">Se borrará para siempre:</p>
          <ul className="list-disc pl-5 text-sm">
            <li>Tus entrenamientos, series y récords.</li>
            <li>Tus rutinas, ejercicios propios y favoritos.</li>
            <li>Tu acceso a GYMPRO.</li>
          </ul>
          <p className="text-sm text-muted">
            La cuenta de otra persona no se toca. Las copias de seguridad hechas antes conservan
            los datos hasta que se borren.
          </p>
          <p className="text-sm text-muted">
            También se borra lo guardado en este dispositivo. Si usas GYMPRO en otro, lo que
            tenga sin enviar se queda allí, aunque ya no podrá enviarse: borra los datos del
            sitio en su navegador.
          </p>
        </div>
        <Link href="/historial/exportar" className="btn">
          Descargar antes mis datos
        </Link>
        <DeleteAccountForm />
        <Link href="/perfil" className="py-2 text-center text-sm text-muted underline">
          Volver sin borrar nada
        </Link>
      </div>
    </>
  );
}
