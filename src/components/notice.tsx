"use client";

import { useSearchParams } from "next/navigation";

/** Aviso cuando una acción no se aplicó porque otro dispositivo cambió los datos. */
export function ConflictNotice() {
  if (useSearchParams().get("aviso") !== "cambiado") return null;
  return (
    <p role="alert" className="card border-danger p-4 text-sm">
      No se ha hecho el cambio: eso ya se había modificado o eliminado desde otro dispositivo.
      Esta es la versión actual.
    </p>
  );
}
