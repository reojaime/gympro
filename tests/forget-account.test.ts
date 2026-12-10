// Al eliminar una cuenta no queda nada suyo en el dispositivo, y lo de la otra no se toca.
import { describe, expect, it } from "vitest";
import { forgetAccount } from "@/features/offline/forget";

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
      "gympro:pendiente:ana:s1": "[]",
      "gympro:pendiente:ana:s2": "[]",
      "gympro:danada:ana:s3": "x",
      "gympro:sin-conexion": snapshot("ana"),
      "gympro:pendiente:luis:s4": "[]",
      "gympro:danada:luis:s5": "x",
    });
    const session = memory({ "gympro:importar": JSON.stringify({ userId: "ana" }) });
    forgetAccount("ana", local, session);
    expect(keys(local)).toEqual(["gympro:danada:luis:s5", "gympro:pendiente:luis:s4"]);
    expect(keys(session)).toEqual([]);
  });

  it("no toca la copia ni el borrador de la otra persona", () => {
    const local = memory({ "gympro:sin-conexion": snapshot("luis") });
    const session = memory({ "gympro:importar": JSON.stringify({ userId: "luis" }) });
    forgetAccount("ana", local, session);
    expect(keys(local)).toEqual(["gympro:sin-conexion"]);
    expect(keys(session)).toEqual(["gympro:importar"]);
  });

  it("con el almacenamiento bloqueado no falla", () => {
    const blocked = new Proxy({} as Storage, {
      get: () => {
        throw new Error("bloqueado");
      },
    });
    expect(() => forgetAccount("ana", blocked, blocked)).not.toThrow();
  });
});
