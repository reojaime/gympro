// Fase 6.5: copia del entrenamiento abierto en el dispositivo.
import { describe, expect, it } from "vitest";
import { clearSnapshot, discardStale, loadSnapshot, saveSnapshot } from "@/features/offline/snapshot";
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
