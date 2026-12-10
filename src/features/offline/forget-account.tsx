"use client";

import { useEffect, useState } from "react";
import { forgetAccount } from "./forget";

export function ForgetAccount({ userId }: { userId: string }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    // Fuera del efecto en sí: el aviso se pinta en el siguiente ciclo.
    queueMicrotask(() => setFailed(!forgetAccount(userId)));
  }, [userId]);

  if (!failed) return null;
  return (
    <p role="alert" className="rounded-lg border border-danger p-3 text-sm">
      Tu cuenta se ha eliminado, pero no se han podido borrar todos sus datos de este
      dispositivo. Bórralos en los ajustes del navegador, en «Datos de sitios».
    </p>
  );
}
