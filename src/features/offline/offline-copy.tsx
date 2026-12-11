"use client";

import { useEffect } from "react";
import { applyServerRender } from "./snapshot";

/** Con sesión abierta, retira la copia sin conexión que ya no corresponda. */
export function OfflineCopy({
  renderId,
  userId,
  openSessionId,
}: {
  /** Distinto en cada respuesta del servidor. */
  renderId: string;
  userId: string;
  openSessionId: string | null | undefined;
}) {
  useEffect(
    () => applyServerRender(renderId, userId, openSessionId),
    [renderId, userId, openSessionId],
  );
  return null;
}
