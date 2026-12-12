// Etapa 0: reproducciones de la cola local, con datos inventados.
// Cada prueba "REPRODUCE" PASA mientras el defecto exista.
import { describe, expect, it } from "vitest";
import { conflictValues } from "@/features/workouts/conflicts";
import {
  acknowledge,
  damagedQueue,
  discardPending,
  enqueue,
  loadQueue,
  saveQueue,
  type Change,
} from "@/features/workouts/queue";
import { parseNumber } from "@/features/workouts/records";
import type { SetRow, Workout } from "@/features/workouts/types";

function box() {
  const data = new Map<string, string>();
  const fail = { read: false, write: null as null | ((key: string) => boolean) };
  const storage = {
    get length() {
      return data.size;
    },
    key: (i: number) => [...data.keys()][i] ?? null,
    getItem: (key: string) => {
      if (fail.read) throw new Error("lectura");
      return data.get(key) ?? null;
    },
    setItem: (key: string, value: string) => {
      if (fail.write?.(key)) throw new Error("QuotaExceededError");
      data.set(key, value);
    },
    removeItem: (key: string) => {
      if (fail.write?.(key)) throw new Error("bloqueado");
      data.delete(key);
    },
  } as unknown as Storage;
  return { data, fail, storage };
}
const change = (id: string, extra: Partial<Change> = {}): Change => ({
  kind: "set",
  id,
  op: `op-${id}`,
  base: 0,
  prior: [],
  data: {},
  ...extra,
});
const key = (user: string) => `gympro:pendiente:${user}:s`;
const ids = (raw: string | undefined) => (JSON.parse(raw ?? "[]") as Change[]).map((c) => c.id);

describe("REPRODUCE: conservación en el dispositivo", () => {
  it("P1: lo ilegible que no cabe aparte se sobrescribe", () => {
    const { data, fail, storage } = box();
    data.set(key("p1"), "ilegible{");
    fail.write = (k) => k.startsWith("gympro:danada:");
    const queue = loadQueue("p1", "s", storage);
    saveQueue("p1", "s", enqueue(queue, change("nueva")), storage);
    expect([...data.values()].join()).not.toContain("ilegible{");
  });

  it("P1: un segundo dato ilegible pisa el primero apartado", () => {
    const { data, storage } = box();
    data.set(key("p1b"), "primero{");
    loadQueue("p1b", "s", storage);
    data.set(key("p1b"), "segundo{");
    loadQueue("p1b", "s", storage);
    expect(damagedQueue("p1b", "s", storage)).toBe("segundo{");
  });

  it("P2: una lectura fallida se toma por cola vacía y se borra lo pendiente", () => {
    const { data, fail, storage } = box();
    saveQueue("p2", "s", [change("serie-1")], storage);
    fail.read = true;
    const queue = loadQueue("p2", "s", storage);
    fail.read = false;
    saveQueue("p2", "s", enqueue(queue, change("serie-2")), storage);
    expect(ids(data.get(key("p2")))).toEqual(["serie-2"]);
  });

  it("P3: una cola solo en memoria pisa lo que escribió otra pestaña", () => {
    const { data, fail, storage } = box();
    fail.write = () => true;
    saveQueue("p3", "s", [change("memoria")], storage);
    fail.write = null;
    data.set(key("p3"), JSON.stringify([change("otra-pestana")]));
    saveQueue("p3", "s", loadQueue("p3", "s", storage), storage);
    expect(ids(data.get(key("p3")))).toEqual(["memoria"]);
  });

  it("P4: confirmado sin poder borrarlo, sigue en disco y se reenviaría", () => {
    const { data, fail, storage } = box();
    const sent = change("serie", { sent: true });
    saveQueue("p4", "s", [sent], storage);
    fail.write = () => true;
    saveQueue("p4", "s", acknowledge([sent], sent, 1), storage);
    expect(ids(data.get(key("p4")))).toEqual(["serie"]);
  });

  it("P12: una operación de tipo desconocido pasa la validación", () => {
    const { data, storage } = box();
    data.set(key("p12"), JSON.stringify([{ kind: "zzz", id: "x", op: "y", prior: [], data: null }]));
    expect(loadQueue("p12", "s", storage)).toHaveLength(1);
  });

  it("N7: editar algo ya enviado sustituye esa operación por otra", () => {
    const [merged] = enqueue([change("serie", { sent: true })], change("serie", { op: "nueva" }));
    expect(merged.op).toBe("nueva");
    expect(merged.prior).toEqual(["op-serie"]);
  });

  it("D1: una confirmación atrasada vacía `prior` y deja sin anular lo que sigue en camino", () => {
    const first = change("notas", { kind: "notes", op: "x", data: { notes: "X" }, sent: true });
    const later = change("notas", { kind: "notes", op: "x2", prior: ["y"], data: { notes: "X" } });
    const [left] = acknowledge([later], first);
    expect(left.prior).toEqual([]);
  });

  it("P7b: quitar un ejercicio elimina sus series sin enviar, sin vuelta atrás", () => {
    const set = change("serie", { set: { exerciseRowId: "ej" } as SetRow });
    const queue = enqueue([set], change("ej", { kind: "exercise_delete", base: 1 }));
    expect(queue.map((c) => c.kind)).toEqual(["exercise_delete"]);
    expect(JSON.stringify(queue)).not.toContain("serie");
  });
});

describe("REPRODUCE: lo que se enseña y se admite", () => {
  it("N3: la tarjeta de conflicto no enseña el peso de una serie sin repeticiones", () => {
    const set = {
      id: "s1",
      exerciseRowId: "e1",
      weight: 100,
      reps: null,
      rir: null,
      rpe: null,
      warmup: false,
      completed: false,
    } as SetRow;
    const empty = { session: {}, exercises: [], sets: [] } as unknown as Workout;
    const view = conflictValues(change("s1", { set, conflict: "changed" }), empty, null);
    expect(view.mine).not.toContain("100");
  });

  it("C7: un descarte que no se ha podido escribir se da por hecho (entrega 4)", async () => {
    const { data, fail, storage } = box();
    saveQueue("A", "s-a", [change("x")], storage);
    fail.write = () => true;
    expect(await discardPending("A", "s-a", undefined, storage)).toBe(true);
    expect(data.size).toBe(1);
  });

  it("N4: la pantalla admite RIR con tres decimales", () => {
    expect(parseNumber("1,25", { max: 10 })).toBe(1.25);
  });
});
