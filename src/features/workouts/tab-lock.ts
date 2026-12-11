"use client";

import { useEffect, useRef, useState } from "react";

export type TabState = "waiting" | "mine" | "other" | "unsupported";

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
      // Sin bloqueos no hay forma segura de que solo escriba una pestaña, y dos a la
      // vez pueden perder series: no se edita.
      const timer = window.setTimeout(() => show("unsupported"), 0);
      return () => window.clearTimeout(timer);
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
