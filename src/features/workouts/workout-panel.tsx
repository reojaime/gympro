"use client";

import { X } from "lucide-react";
import { createContext, useContext, useId, useLayoutEffect, useRef, type ReactNode } from "react";

/** El resto de la página queda inerte mientras hay un diálogo modal. */
export const PanelNotice = createContext<{ warningId?: string; message: ReactNode }>({ message: null });

export function WorkoutPanel({
  title,
  children,
  onClose,
  onBack,
  triggerId,
  busy = false,
}: {
  title: string;
  children: ReactNode;
  onClose: () => void;
  onBack?: () => void;
  triggerId: string;
  busy?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const { warningId, message } = useContext(PanelNotice);

  useLayoutEffect(() => {
    const dialog = ref.current!;
    const active = document.activeElement;
    const trigger = active instanceof HTMLButtonElement && active.hasAttribute("aria-haspopup")
      ? active : document.getElementById(triggerId);
    dialog.showModal();
    dialog.querySelector<HTMLElement>("[data-initial]")?.focus();

    // El teclado móvil puede reducir la zona visible sin cambiar el alto de la página.
    const viewport = window.visualViewport;
    const resize = () => {
      if (!viewport || viewport.scale !== 1) return;
      dialog.style.maxHeight = `min(90dvh, ${viewport.height - 8}px)`;
      dialog.style.bottom = `${window.innerHeight - viewport.height - viewport.offsetTop}px`;
      const field = document.activeElement;
      if (field instanceof HTMLElement && dialog.contains(field)) {
        field.scrollIntoView({ block: "nearest" });
      }
    };
    resize();
    viewport?.addEventListener("resize", resize);
    viewport?.addEventListener("scroll", resize);
    return () => {
      viewport?.removeEventListener("resize", resize);
      viewport?.removeEventListener("scroll", resize);
      dialog.close();
      const target = trigger?.isConnected ? trigger : document.getElementById(triggerId);
      target?.focus({ preventScroll: true });
    };
  }, [triggerId]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      aria-busy={busy}
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) (onBack ?? onClose)();
      }}
      className="workout-panel inset-x-0 top-auto bottom-0 mx-auto w-full max-w-xl rounded-t-2xl bg-surface text-text backdrop:bg-black/60"
    >
      <div className="flex shrink-0 items-center justify-between gap-3 px-4 pt-3 pb-2">
        <h2 id={titleId} className="line-clamp-2 text-2xl leading-tight font-bold wrap-anywhere">
          {title}
        </h2>
        <button type="button" aria-label="Cerrar" disabled={busy} onClick={onClose} className="btn size-12 shrink-0 px-0">
          <X aria-hidden size={22} />
        </button>
      </div>
      {warningId && (
        <div role="alert" className="mx-4">
          <button
            type="button"
            disabled={busy}
            className="btn btn-danger w-full px-2 text-sm"
            onClick={() => {
              onClose();
              requestAnimationFrame(() => {
                const warning = document.getElementById(warningId);
                warning?.focus({ preventScroll: true });
                warning?.scrollIntoView({ block: "start" });
              });
            }}
          >
            Revisar aviso de guardado
          </button>
        </div>
      )}
      {message}
      <div className="flex min-h-0 flex-col gap-3 overflow-y-auto overscroll-contain scroll-py-2 px-4 pt-2 pb-[calc(1rem+env(safe-area-inset-bottom))] wrap-anywhere [&>*]:shrink-0">
        {children}
      </div>
    </dialog>
  );
}
