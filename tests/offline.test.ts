// Fase 6.5: copia del entrenamiento abierto en el dispositivo.
import { describe, expect, it } from "vitest";
import { discardPending, loadQueue, lockName, saveQueue, type Change } from "@/features/workouts/queue";
import {
  applyServerRender,
  clearSnapshot,
  closeAccount,
  discardStale,
  isElsewhere,
  loadSnapshot,
  saveSnapshot,
} from "@/features/offline/snapshot";
import manifest from "@/app/manifest";
import { contentSecurityPolicy } from "@/lib/csp";
import { isPublicPath } from "@/lib/routes";
import { config } from "@/proxy";

function memory(): Storage {
  const data = new Map<string, string>();
  return {
    get length() {
      return data.size;
    },
    clear: () => data.clear(),
    key: (i) => [...data.keys()][i] ?? null,
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => void data.set(k, v),
    removeItem: (k) => void data.delete(k),
  };
}

const blocked = new Proxy({} as Storage, {
  get: () => () => {
    throw new Error("bloqueado");
  },
});

const snapshot = (status: "active" | "paused" | "completed" = "active") => ({
  userId: "usuario-a",
  workout: {
    session: {
      id: "sesion-1",
      name: "Pierna",
      status,
      startedAt: "2026-12-10T10:00:00Z",
      endedAt: null,
      pausedAt: null,
      pausedSeconds: 0,
      notes: "",
    },
    exercises: [],
    sets: [],
  },
  history: { bests: [], sessions: [] },
  library: [],
});

describe("copia del entrenamiento abierto", () => {
  it("se guarda y se recupera igual", () => {
    const box = memory();
    saveSnapshot(snapshot(), box);
    expect(loadSnapshot(box)).toEqual(snapshot());
  });

  it("un entrenamiento cerrado no se ofrece, y borra la copia anterior", () => {
    const box = memory();
    saveSnapshot(snapshot(), box);
    saveSnapshot(snapshot("completed"), box);
    expect(loadSnapshot(box)).toBeNull();
    expect(box.length).toBe(0);
  });

  it.each(["no es json", "null", "{}", '{"userId":"a","workout":{}}'])(
    "datos estropeados (%s) no rompen la pantalla",
    (raw) => {
      const box = memory();
      box.setItem("gympro:sin-conexion", raw);
      expect(loadSnapshot(box)).toBeNull();
    },
  );

  it("sin almacenamiento no falla", () => {
    expect(() => saveSnapshot(snapshot(), blocked)).not.toThrow();
    expect(() => clearSnapshot(blocked)).not.toThrow();
    expect(loadSnapshot(blocked)).toBeNull();
  });

  it("se borra si entra otra cuenta", () => {
    const box = memory();
    saveSnapshot(snapshot(), box);
    discardStale("usuario-b", "sesion-1", box);
    expect(loadSnapshot(box)).toBeNull();
  });

  it.each([null, "sesion-2"])("se borra si ese entrenamiento ya no está abierto (%s)", (open) => {
    const box = memory();
    saveSnapshot(snapshot(), box);
    discardStale("usuario-a", open, box);
    expect(loadSnapshot(box)).toBeNull();
  });

  it.each(["sesion-1", undefined])(
    "se conserva si sigue abierto o no se ha podido saber (%s)",
    (open) => {
      const box = memory();
      saveSnapshot(snapshot(), box);
      discardStale("usuario-a", open, box);
      expect(loadSnapshot(box)).not.toBeNull();
    },
  );
});

describe("una pestaña antigua no deja los datos de otra cuenta", () => {
  it("después de cerrar sesión ya no vuelve a guardar su copia", () => {
    const box = memory();
    saveSnapshot(snapshot(), box);
    closeAccount(box);
    saveSnapshot(snapshot(), box);
    expect(loadSnapshot(box)).toBeNull();
  });

  it("ni cuando ya ha entrado otra persona", () => {
    const box = memory();
    discardStale("usuario-b", null, box);
    saveSnapshot(snapshot(), box);
    expect(loadSnapshot(box)).toBeNull();
  });

  it("al volver a entrar con la misma cuenta se guarda como siempre", () => {
    const box = memory();
    closeAccount(box);
    discardStale("usuario-a", "sesion-1", box);
    saveSnapshot(snapshot(), box);
    expect(loadSnapshot(box)).toEqual(snapshot());
  });

  it("no da por guardada una copia que no ha guardado", () => {
    const box = memory();
    closeAccount(box);
    expect(saveSnapshot(snapshot(), box)).toBe(false);
  });

  it("la pantalla antigua sabe que su sesión ya no es la abierta", () => {
    const box = memory();
    expect(isElsewhere("usuario-a", box)).toBe(false);
    discardStale("usuario-a", "sesion-1", box);
    expect(isElsewhere("usuario-a", box)).toBe(false);
    discardStale("usuario-b", null, box);
    expect(isElsewhere("usuario-a", box)).toBe(true);
    closeAccount(box);
    expect(isElsewhere("usuario-a", box)).toBe(true);
  });

  it("sin almacenamiento no bloquea a nadie", () => {
    expect(isElsewhere("usuario-a", blocked)).toBe(false);
  });

  it("avisa si el dispositivo no deja guardar la copia", () => {
    expect(saveSnapshot(snapshot(), memory())).toBe(true);
    expect(saveSnapshot(snapshot(), blocked)).toBe(false);
  });
});

describe("una pantalla recuperada del historial", () => {
  it("no vuelve a poner su cuenta como la abierta", () => {
    const box = memory();
    applyServerRender("visita-1", "usuario-a", "sesion-1", box);
    closeAccount(box);
    applyServerRender("visita-2", "usuario-b", null, box);
    // «Atrás» en la pestaña antigua vuelve a montar lo que el servidor envió entonces.
    applyServerRender("visita-1", "usuario-a", "sesion-1", box);
    expect(isElsewhere("usuario-a", box)).toBe(true);
    expect(saveSnapshot(snapshot(), box)).toBe(false);
  });

  it("una visita nueva al servidor con la misma cuenta sí la pone", () => {
    const box = memory();
    applyServerRender("visita-3", "usuario-a", "sesion-1", box);
    closeAccount(box);
    applyServerRender("visita-4", "usuario-a", "sesion-1", box);
    expect(isElsewhere("usuario-a", box)).toBe(false);
  });
});

describe("descartar cambios pendientes desde la lista", () => {
  const change: Change = { kind: "notes", id: "sesion-1", op: "op-1", base: 0, prior: [], data: { notes: "x" } };
  const asked: string[] = [];
  /** Los bloqueos del navegador: `busy` es que otra pestaña tiene el turno. */
  const locks = (busy: boolean) =>
    ({
      request: async (name: string, _options: LockOptions, run: (lock: object | null) => unknown) => {
        asked.push(name);
        return run(busy ? null : {});
      },
    }) as unknown as LockManager;

  it("los borra si nadie tiene abierto ese entrenamiento", async () => {
    const box = memory();
    saveQueue("usuario-a", "sesion-1", [change], box);
    expect(await discardPending("usuario-a", "sesion-1", locks(false), box)).toBe(true);
    expect(loadQueue("usuario-a", "sesion-1", box)).toEqual([]);
    expect(asked.at(-1)).toBe(lockName("sesion-1"));
  });

  it("no los toca si otra pestaña lo tiene abierto", async () => {
    const box = memory();
    saveQueue("usuario-a", "sesion-1", [change], box);
    expect(await discardPending("usuario-a", "sesion-1", locks(true), box)).toBe(false);
    expect(loadQueue("usuario-a", "sesion-1", box)).toEqual([change]);
  });
});

describe("aplicación instalable", () => {
  const matches = (path: string) => new RegExp(`^${config.matcher[0]}$`).test(path);

  it("la pantalla de reserva no pide sesión", () => {
    expect(isPublicPath("/sin-conexion")).toBe(true);
  });

  it("los archivos de instalación no pasan por el control de acceso", () => {
    for (const path of ["/sw.js", "/manifest.webmanifest", "/iconos/icono-192.png"]) {
      expect(matches(path)).toBe(false);
    }
    expect(matches("/inicio")).toBe(true);
  });

  it("la política de contenido permite solo el service worker propio", () => {
    expect(contentSecurityPolicy("abc", false)).toContain("worker-src 'self'");
  });

  it("tiene los iconos que piden los móviles", () => {
    const { icons, display, start_url } = manifest();
    expect(display).toBe("standalone");
    expect(start_url).toBe("/inicio");
    expect(icons?.map((i) => i.sizes)).toEqual(["192x192", "512x512", "512x512"]);
  });
});
