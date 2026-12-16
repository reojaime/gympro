// Al eliminar una cuenta no queda nada suyo en el dispositivo, y lo de la otra no se toca.
import { describe, expect, it } from "vitest";
import { forgetAccount } from "@/features/offline/forget";
import { loadSnapshot, saveSnapshot, type Snapshot } from "@/features/offline/snapshot";

function memory(entries: Record<string, string>): Storage {
  const data = new Map(Object.entries(entries));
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
const keys = (storage: Storage) =>
  Array.from({ length: storage.length }, (_, i) => storage.key(i)).sort();

const snapshot = (userId: string) =>
  JSON.stringify({
    userId,
    workout: { session: { id: "s", status: "active" }, exercises: [], sets: [] },
    history: { bests: [], sessions: [] },
    library: [],
  });

describe("olvidar una cuenta eliminada", () => {
  it("borra sus cambios pendientes, su copia sin conexión y su borrador de importación", () => {
    const local = memory({
      "gympro:pantalla:ana": "1",
      "gympro:pantalla:luis": "1",
      "gympro:pendiente:ana:s1": "[]",
      "gympro:pendiente:ana:s2": "[]",
      "gympro:danada:ana:s3": "x",
      "gympro:sin-conexion": snapshot("ana"),
      "gympro:pendiente:luis:s4": "[]",
      "gympro:danada:luis:s5": "x",
    });
    const session = memory({ "gympro:importar": JSON.stringify({ userId: "ana" }) });
    forgetAccount("ana", local, session);
    expect(keys(local)).toEqual(["gympro:danada:luis:s5", "gympro:pantalla:luis", "gympro:pendiente:luis:s4"]);
    expect(keys(session)).toEqual([]);
  });

  it("no toca la copia ni el borrador de la otra persona", () => {
    const local = memory({ "gympro:sin-conexion": snapshot("luis") });
    const session = memory({ "gympro:importar": JSON.stringify({ userId: "luis" }) });
    forgetAccount("ana", local, session);
    expect(keys(local)).toEqual(["gympro:sin-conexion"]);
    expect(keys(session)).toEqual(["gympro:importar"]);
  });

  it("una pestaña antigua de esa cuenta ya no puede volver a guardar su copia", () => {
    const local = memory({ "gympro:cuenta": "ana" });
    forgetAccount("ana", local, memory({}));
    saveSnapshot(JSON.parse(snapshot("ana")) as Snapshot, local);
    expect(loadSnapshot(local)).toBeNull();
  });

  it("no cambia quién tiene la sesión si es la otra persona", () => {
    const local = memory({ "gympro:cuenta": "luis" });
    forgetAccount("ana", local, memory({}));
    expect(local.getItem("gympro:cuenta")).toBe("luis");
  });

  it("dice que ha terminado cuando lo ha borrado todo", () => {
    const local = memory({ "gympro:pendiente:ana:s1": "[]" });
    expect(forgetAccount("ana", local, memory({}))).toBe(true);
  });

  it("con el almacenamiento bloqueado no se rompe, pero avisa de que no ha podido", () => {
    const blocked = new Proxy({} as Storage, {
      get: () => {
        throw new Error("bloqueado");
      },
    });
    expect(forgetAccount("ana", blocked, blocked)).toBe(false);
  });

  it("si una parte falla, borra las demás y avisa", () => {
    const local = memory({
      "gympro:pendiente:ana:s1": "[]",
      "gympro:sin-conexion": snapshot("ana"),
    });
    const failing: Storage = {
      ...local,
      get length() {
        return local.length;
      },
      removeItem: (key) => {
        if (key.startsWith("gympro:pendiente:")) throw new Error("no se puede");
        local.removeItem(key);
      },
    };
    const session = memory({ "gympro:importar": JSON.stringify({ userId: "ana" }) });
    expect(forgetAccount("ana", failing, session)).toBe(false);
    expect(keys(local)).toEqual(["gympro:pendiente:ana:s1"]);
    expect(keys(session)).toEqual([]);
  });

  it("una copia que no se puede leer cuenta como no borrada: no se sabe de quién es", () => {
    const local = memory({ "gympro:sin-conexion": "{roto" });
    expect(forgetAccount("ana", local, memory({}))).toBe(false);
    expect(keys(local)).toEqual(["gympro:sin-conexion"]);
  });
});
