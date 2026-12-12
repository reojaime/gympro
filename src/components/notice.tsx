"use client";

import { useSearchParams } from "next/navigation";

/** Aviso cuando una acción no se aplicó porque otro dispositivo cambió los datos. */
export function ConflictNotice() {
  const notice = useSearchParams().get("aviso");
  if (notice !== "cambiado" && notice !== "otra-cuenta") return null;
  return (
    <p role="alert" className="card border-danger p-4 text-sm">
      {notice === "cambiado"
        ? "No se ha hecho el cambio: eso ya se había modificado o eliminado desde otro dispositivo. Esta es la versión actual."
        : "No se ha hecho: esa pantalla era de otra cuenta. Esta es la cuenta abierta ahora."}
    </p>
  );
}
