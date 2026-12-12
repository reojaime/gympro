"use client";

import { createContext, useContext, type ReactNode } from "react";
import { ElsewhereNotice } from "@/features/offline/elsewhere-notice";
import { useElsewhere } from "@/features/offline/use-elsewhere";
import { useUnsavedWarning } from "./leaving";
import { OWNER_FIELD } from "./owner";

const Owner = createContext("");

/** De quién es esta pantalla, para las llamadas que no salen de un formulario. */
export const useOwner = () => useContext(Owner);

/** Va en todo formulario privado: el servidor no hace nada sin él. */
export function OwnerField() {
  return <input type="hidden" name={OWNER_FIELD} value={useContext(Owner)} />;
}

/**
 * El único sitio que bloquea la parte privada cuando se cierra sesión o entra otra
 * cuenta. Oculta el contenido sin desmontarlo (el entrenamiento suelta por su cuenta
 * el turno de la pestaña): no se pierde nada de lo que haya en memoria.
 */
export function AccountGuard({ userId, children }: { userId: string; children: ReactNode }) {
  const elsewhere = useElsewhere(userId);

  // Sea de la cuenta que sea y esté la pantalla que esté a la vista.
  useUnsavedWarning();

  return (
    <Owner.Provider value={userId}>
      <div hidden={elsewhere} className={elsewhere ? undefined : "contents"}>
        {children}
      </div>
      {elsewhere && (
        <div className="px-4 py-10">
          <ElsewhereNotice />
        </div>
      )}
    </Owner.Provider>
  );
}
