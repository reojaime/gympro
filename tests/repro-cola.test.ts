// Etapa 0: reproducciones de la cola local, con datos inventados.
// Cada prueba "REPRODUCE" PASA mientras el defecto exista. Aquí quedan solo los que
// siguen abiertos; lo corregido en la entrega 1b (P1, P2, P3, N7, D1, P7b, N3, C7, P12)
// se comprueba en save-queue.test.ts y save-flow.test.ts.
import { describe, expect, it } from "vitest";
import {
  acknowledge,
  saveQueue,
  type Change,
} from "@/features/workouts/queue";
import { parseNumber } from "@/features/workouts/records";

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
/** Datos de una serie, completos como los escribe la app. */
const SERIE = {
  session_exercise_id: "ej",
  weight_kg: 60,
  reps: 8,
  rir: null,
  rpe: null,
  is_warmup: false,
  is_completed: false,
  completed_at: null,
  rest_ends_at: null,
};
const change = (id: string, extra: Partial<Change> = {}): Change => ({
  kind: "set",
  id,
  op: `op-${id}`,
  base: 0,
  prior: [],
  data: SERIE,
  ...extra,
});
const key = (user: string) => `gympro:pendiente:${user}:s`;
const ids = (raw: string | undefined) => (JSON.parse(raw ?? "[]") as Change[]).map((c) => c.id);

describe("REPRODUCE: conservación en el dispositivo", () => {
  it("P4: confirmado sin poder borrarlo, sigue en disco y se reenviaría", () => {
    const { data, fail, storage } = box();
    const sent = change("serie", { sent: true });
    saveQueue("p4", "s", [sent], storage);
    fail.write = () => true;
    saveQueue("p4", "s", acknowledge([sent], sent, 1), storage);
    expect(ids(data.get(key("p4")))).toEqual(["serie"]);
  });
});

describe("REPRODUCE: lo que se enseña y se admite", () => {
  it("N4: la pantalla admite RIR con tres decimales", () => {
    expect(parseNumber("1,25", { max: 10 })).toBe(1.25);
  });
});
