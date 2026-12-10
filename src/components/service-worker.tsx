"use client";

import { useEffect } from "react";

/** Prepara el modo sin conexión. En desarrollo no, para no servir archivos viejos. */
export function ServiceWorker() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker
      .register("/sw.js", { updateViaCache: "none" })
      .then(() => navigator.serviceWorker.ready)
      .then((registration) => registration.active?.postMessage("actualizar"))
      .catch(() => {
        // Sin service worker la aplicación funciona igual, pero necesita Internet.
      });
  }, []);
  return null;
}
