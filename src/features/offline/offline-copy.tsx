"use client";

import { useEffect } from "react";
import { applyServerRender } from "./snapshot";

/** Con sesión abierta, retira la copia sin conexión que ya no corresponda. */
export function OfflineCopy({
  renderId,
  userId,
  openSessionId,
  seenMark,
}: {
  /** Distinto en cada respuesta del servidor. */
  renderId: string;
  userId: string;
  openSessionId: string | null | undefined;
  /** La marca de cuenta que llevaba la petición de esta respuesta. */
  seenMark: string | null;
}) {
  useEffect(
    () => applyServerRender(renderId, userId, openSessionId, undefined, seenMark),
    [renderId, userId, openSessionId, seenMark],
  );
  return null;
}
