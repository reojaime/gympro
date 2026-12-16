import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { awaitingResume, screenPreference, setScreenPreference, watchScreen } from "@/features/workouts/screen";

class Lock extends EventTarget {
  released = false;
  release = vi.fn(async () => {
    this.released = true;
    this.dispatchEvent(new Event("release"));
  });
}

const tick = () => new Promise((resolve) => setTimeout(resolve, 0));
const request = vi.fn<() => Promise<Lock>>(async () => new Lock());
const start = () => watchScreen("A", "active", "mine", false, false)!;
const fire = (type: string) => window.dispatchEvent(new Event(type));
function visible(value: boolean) {
  Object.assign(document, { visibilityState: value ? "visible" : "hidden" });
  document.dispatchEvent(new Event("visibilitychange"));
}

beforeEach(() => {
  const values = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => values.set(key, value),
    removeItem: (key: string) => values.delete(key),
  });
  vi.stubGlobal("window", new EventTarget());
  vi.stubGlobal("document", Object.assign(new EventTarget(), { cookie: "" }));
  vi.stubGlobal("navigator", { onLine: false, wakeLock: { request } });
  visible(true);
  request.mockClear();
});

afterEach(async () => {
  await tick();
  vi.unstubAllGlobals();
});

it("empieza apagado y solo cambia para la cuenta actual", async () => {
  const stop = start();
  await tick();
  expect(request).not.toHaveBeenCalled();
  expect(screenPreference("A")).toBe("off");
  expect(setScreenPreference("A", true)).toBe(true);
  expect(screenPreference("B")).toBe("off");
  localStorage.setItem("gympro:cuenta", "B");
  expect(setScreenPreference("A", false)).toBe(false);
  localStorage.setItem("gympro:cuenta", "A");
  expect(screenPreference("A")).toBe("on");
  stop();
});

it("no finge éxito sin almacenamiento o sin API", async () => {
  vi.stubGlobal("localStorage", {
    getItem() { throw Error(); },
    setItem() { throw Error(); },
  });
  expect(setScreenPreference("A", true)).toBe(false);
  expect(screenPreference("A")).toBe("unavailable");
  const stop = start();
  vi.stubGlobal("navigator", {});
  expect(screenPreference("A")).toBe("unsupported");
  fire("storage");
  await tick();
  expect(request).not.toHaveBeenCalled();
  stop();
});

it("un fallo de escritura conserva la preferencia que se pudo leer", () => {
  setScreenPreference("A", true);
  vi.spyOn(localStorage, "removeItem").mockImplementation(() => { throw Error(); });
  expect(setScreenPreference("A", false)).toBe(false);
  expect(screenPreference("A")).toBe("on");
});

it("tras pausar sin poder releer, solo vuelve a pedir pantalla al contabilizar la pausa", async () => {
  setScreenPreference("A", true);
  const session = { status: "active", pausedAt: null, pausedSeconds: 12, notes: "" } as const;
  const before = session.pausedSeconds;
  const watch = (fresh: { status: "active"; pausedAt: null; pausedSeconds: number; notes: string }) =>
    watchScreen("A", fresh.status, "mine", false, awaitingResume(before, fresh));
  expect(watch(session)).toBeUndefined();
  expect(watch({ ...session, notes: "Solo local" })).toBeUndefined();
  expect(watch({ ...session, pausedSeconds: 9 })).toBeUndefined();
  await tick();
  expect(request).not.toHaveBeenCalled();
  const stop = watch({ ...session, pausedSeconds: 36 });
  await tick();
  expect(request).toHaveBeenCalledOnce();
  stop?.();
});

it("cero es una referencia válida y una reanudación local confirmada la quita", () => {
  const active = { status: "active", pausedAt: null, pausedSeconds: 0 } as const;
  expect(awaitingResume(0, active)).toBe(true);
  expect(awaitingResume(0, { ...active, pausedSeconds: 1 })).toBe(false);
  expect(awaitingResume(null, active)).toBe(false);
});

it("un contador mayor no basta con sesión pausada, cerrada o incoherente", () => {
  const session = { pausedAt: null, pausedSeconds: 10 };
  for (const status of ["paused", "completed", "cancelled"] as const) {
    expect(awaitingResume(2, { ...session, status })).toBe(true);
  }
  expect(awaitingResume(2, { ...session, status: "active", pausedAt: "2026-12-14T09:00:00Z" })).toBe(true);
});

it("no pide pantalla en espera, pausa, cierre, historial ni sin turno", async () => {
  setScreenPreference("A", true);
  for (const status of ["paused", "cancelled", "completed"] as const)
    expect(watchScreen("A", status, "mine", false, false)).toBeUndefined();
  for (const tab of ["other", "waiting", "unsupported"] as const)
    expect(watchScreen("A", "active", tab, false, false)).toBeUndefined();
  expect(watchScreen("A", "active", "mine", true, false)).toBeUndefined();
  expect(watchScreen("A", "active", "mine", false, true)).toBeUndefined();
  await tick();
  expect(request).not.toHaveBeenCalled();
});

it("sin conexión, libera en segundo plano, al salir, desactivar y cambiar de cuenta", async () => {
  setScreenPreference("A", true);
  visible(false);
  const stop = start();
  await tick();
  expect(request).not.toHaveBeenCalled();
  visible(true);
  visible(true);
  await tick();
  expect(request.mock.calls).toEqual([["screen"]]);
  visible(false);
  await tick();
  expect((await request.mock.results[0].value).release).toHaveBeenCalledOnce();
  visible(true);
  await tick();
  fire("pagehide");
  await tick();
  expect((await request.mock.results[1].value).released).toBe(true);
  fire("pageshow");
  await tick();
  setScreenPreference("A", false);
  fire("storage");
  await tick();
  expect((await request.mock.results[2].value).released).toBe(true);
  setScreenPreference("A", true);
  fire("storage");
  await tick();
  document.cookie = "gympro-cuenta=B.1";
  fire("storage");
  await tick();
  expect((await request.mock.results[3].value).released).toBe(true);
  stop();
});

it("espera una concesión tardía, la suelta y solo conserva la nueva", async () => {
  setScreenPreference("A", true);
  const late = new Lock();
  let resolve!: (value: Lock) => void;
  request.mockImplementationOnce(() => new Promise<Lock>((done) => { resolve = done; }));
  const stop = start();
  await tick();
  stop();
  const again = start();
  await tick();
  expect(request).toHaveBeenCalledOnce();
  resolve(late);
  await tick();
  expect(late.release).toHaveBeenCalledOnce();
  expect(request).toHaveBeenCalledTimes(2);
  const current = await request.mock.results[1].value;
  expect(current.released).toBe(false);
  again();
  await tick();
  expect(current.release).toHaveBeenCalledOnce();
});

it("no insiste si el sistema deniega o retira el bloqueo", async () => {
  setScreenPreference("A", true);
  request.mockRejectedValueOnce(Error());
  const stop = start();
  await tick();
  visible(true);
  fire("storage");
  await tick();
  expect(request).toHaveBeenCalledOnce();
  visible(false);
  visible(true);
  await tick();
  await (await request.mock.results[1].value).release();
  fire("storage");
  await tick();
  expect(request).toHaveBeenCalledTimes(2);
  stop();
});
