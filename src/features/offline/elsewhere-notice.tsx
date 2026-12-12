"use client";

import { useUnsavedWarning } from "@/features/auth/leaving";
import { onlyInMemory } from "@/features/workouts/queue";

/** Lo que se ve en una pantalla cuya cuenta ya no es la abierta en el dispositivo. */
export function ElsewhereNotice() {
  // Recargar borra la memoria: con algo ahí, no se ofrece.
  const unsaved = onlyInMemory();
  // La pantalla sin conexión no tiene parte privada que lo haga.
  useUnsavedWarning();
  return (
    <div role="alert" className="card mx-auto flex w-full max-w-md flex-col gap-3 p-6 text-center">
      <h1 className="text-xl font-black">Esta sesión ya no está abierta</h1>
      <p className="text-muted">Se ha cerrado sesión o ha entrado otra cuenta en este dispositivo.</p>
      {unsaved ? (
        <p className="font-semibold text-danger">
          No cierres ni recargues esta pestaña: hay cambios ({unsaved}) que este navegador no ha
          podido guardar y solo están aquí. Abre otra pestaña, entra con la cuenta de antes y
          vuelve a esta: se enviarán.
        </p>
      ) : (
        <>
          <p className="text-muted">
            Lo que no se hubiera enviado sigue guardado y se enviará al volver a entrar con la
            cuenta de antes.
          </p>
          {/* Navegación completa a propósito: pide al servidor de quién es la sesión. */}
          <a href="/auth/continuar" className="btn btn-primary">
            Continuar
          </a>
        </>
      )}
    </div>
  );
}
