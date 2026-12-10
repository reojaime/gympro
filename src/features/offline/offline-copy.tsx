"use client";

import { useEffect } from "react";
import { discardStale } from "./snapshot";

/** Con sesión abierta, retira la copia sin conexión que ya no corresponda. */
export function OfflineCopy({
  userId,
  openSessionId,
}: {
  userId: string;
  openSessionId: string | null | undefined;
}) {
  useEffect(() => discardStale(userId, openSessionId), [userId, openSessionId]);
  return null;
}
