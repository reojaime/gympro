import { isElsewhere } from "@/features/offline/snapshot";
import type { TabState } from "./tab-lock";
import type { Session, Status } from "./types";

export const screenKey = (userId: string) => "gympro:pantalla:" + userId;

export function screenPreference(userId: string) {
  try {
    if (typeof navigator.wakeLock?.request !== "function") return "unsupported";
    if (isElsewhere(userId)) return "unavailable";
    return localStorage.getItem(screenKey(userId)) === "1" ? "on" : "off";
  } catch {
    return "unavailable";
  }
}

export function setScreenPreference(userId: string, enabled: boolean) {
  try {
    if (isElsewhere(userId)) return false;
    if (enabled) localStorage.setItem(screenKey(userId), "1");
    else localStorage.removeItem(screenKey(userId));
    return screenPreference(userId) === (enabled ? "on" : "off");
  } catch {
    return false;
  }
}

/**
 * Una lectura activa anterior a la pausa puede seguir en pantalla si falló la
 * actualización. Solo el servidor acumula segundos de pausa al reanudar.
 * Si el contador no avanzó, esperamos la confirmación de reanudar aquí.
 */
export function awaitingResume(
  beforePause: number | null,
  session: Pick<Session, "status" | "pausedAt" | "pausedSeconds">,
) {
  if (beforePause === null) return false;
  return !(session.status === "active" && session.pausedAt === null &&
    session.pausedSeconds > beforePause);
}

// Una petición en vuelo como máximo, incluso entre desmontajes y remontajes.
// La API no permite cancelar una promesa pendiente.
let serial = Promise.resolve();

export function watchScreen(
  userId: string,
  status: Status,
  tab: TabState,
  historyMode: boolean,
  blocked: boolean,
) {
  if (status !== "active" || tab !== "mine" || historyMode || blocked) return;
  let hidden = false;
  let wanted = false;
  let generation = 0;
  let held: WakeLockSentinel | undefined;
  const eligible = () =>
    !hidden && document.visibilityState === "visible" && screenPreference(userId) === "on";

  function update() {
    const next = eligible();
    if (next === wanted) return;
    wanted = next;
    const turn = ++generation;
    serial = serial.then(async () => {
      if (!next) {
        const previous = held;
        held = undefined;
        if (previous && !previous.released) await previous.release();
        return;
      }
      if (turn !== generation || !eligible()) return;
      const lock = await navigator.wakeLock.request("screen");
      if (lock.released) return;
      if (turn !== generation || !eligible()) {
        await lock.release();
        return;
      }
      held = lock;
      // Si el sistema lo retira, esperar a otra activación o vuelta al primer plano.
      lock.addEventListener("release", () => {
        if (held === lock) held = undefined;
      }, { once: true });
    }).catch(() => {
      // El sistema puede denegarlo. No insistir ni interrumpir el entrenamiento.
    });
  }

  const hide = () => { hidden = true; update(); };
  const show = () => { hidden = false; update(); };
  window.addEventListener("pagehide", hide);
  window.addEventListener("pageshow", show);
  window.addEventListener("storage", update);
  window.addEventListener("gympro-screen", update);
  document.addEventListener("visibilitychange", update);
  update();
  return () => {
    window.removeEventListener("pagehide", hide);
    window.removeEventListener("pageshow", show);
    window.removeEventListener("storage", update);
    window.removeEventListener("gympro-screen", update);
    document.removeEventListener("visibilitychange", update);
    hide();
  };
}
