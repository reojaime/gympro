"use client";

import { useEffect, useRef, useState } from "react";

export type TabState = "waiting" | "mine" | "other";

/**
 * Para navegadores sin bloqueos: manda la última pestaña que se abre. Se apunta en
 * el almacenamiento y las demás se enteran por el aviso "storage".
 */
export function claimTab(
  name: string,
  storage: Storage,
  events: EventTarget,
  show: (mine: boolean) => void,
) {
  const id = crypto.randomUUID();
  const changed = (event: Event) => {
    const { key, newValue } = event as StorageEvent;
    if (key === name && newValue !== id) show(false);
  };
  const take = () => {
    try {
      storage.setItem(name, id);
    } catch {
      // Sin almacenamiento no hay cola compartida que pisar.
    }
    show(true);
  };
  events.addEventListener("storage", changed);
  take();
  return { take, release: () => events.removeEventListener("storage", changed) };
}

/**
 * Un entrenamiento solo se edita en una pestaña a la vez: así dos no pueden
 * pisarse la cola de cambios. Usa los bloqueos del navegador, que se liberan solos
 * al cerrar la pestaña; la que esperaba toma entonces el relevo.
 */
export function useTabLock(name: string) {
  const [state, setState] = useState<TabState>("waiting");
  /** Igual que `state === "mine"`, pero al día también dentro de un envío en curso. */
  const mine = useRef(false);
  const take = useRef<() => void>(() => {});

  useEffect(() => {
    let gone = false;
    let release = () => {};
    let queued: AbortController | undefined;
    const show = (next: TabState) => {
      if (gone) return;
      mine.current = next === "mine";
      setState(next);
    };
    const locks = navigator.locks;
    if (!locks) {
      let claim: ReturnType<typeof claimTab> | undefined;
      const timer = window.setTimeout(() => {
        // Se llega al almacenamiento dentro de claimTab: si está bloqueado, no rompe.
        const box = { setItem: (k: string, v: string) => localStorage.setItem(k, v) } as Storage;
        claim = claimTab(name, box, window, (own) => show(own ? "mine" : "other"));
        take.current = claim.take;
      }, 0);
      return () => {
        gone = true;
        mine.current = false;
        window.clearTimeout(timer);
        claim?.release();
      };
    }

    /** Se queda con el turno hasta que se suelte. */
    const hold = () => {
      if (gone) return Promise.resolve();
      show("mine");
      return new Promise<void>((resolve) => (release = resolve));
    };
    const request = (options: LockOptions) => {
      locks.request(name, options, hold).catch(() => {
        // O la hemos cancelado nosotros, u otra pestaña nos ha quitado el turno.
        if (!gone && !options.signal?.aborted) wait();
      });
    };
    const wait = () => {
      show("other");
      queued = new AbortController();
      request({ signal: queued.signal });
    };

    locks
      .request(name, { ifAvailable: true }, (lock) => {
        if (lock) return hold();
        if (!gone) wait();
        return Promise.resolve();
      })
      .catch(() => {
        if (!gone) wait();
      });

    take.current = () => {
      queued?.abort();
      request({ steal: true });
    };

    return () => {
      gone = true;
      mine.current = false;
      queued?.abort();
      release();
    };
  }, [name]);

  return { state, mine, take: () => take.current() };
}
