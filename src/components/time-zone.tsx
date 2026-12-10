"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/**
 * Avisa al servidor de la zona horaria del dispositivo, para que «hoy», las
 * semanas y el calendario sean los de la persona. Solo recarga si cambia.
 */
export function TimeZoneSync({ current }: { current: string }) {
  const router = useRouter();
  useEffect(() => {
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (!zone || zone === current) return;
    document.cookie = `tz=${encodeURIComponent(zone)}; path=/; max-age=31536000; samesite=lax`;
    router.refresh();
  }, [current, router]);
  return null;
}
