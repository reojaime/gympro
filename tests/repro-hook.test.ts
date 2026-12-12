// Etapa 0: reproducciones de la lógica real de `useWorkout`, con React sustituido
// por lo mínimo (sin navegador) y el servidor simulado. Datos inventados.
// Cada prueba "REPRODUCE" PASA mientras el defecto exista.
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Change } from "@/features/workouts/queue";
import type { Workout } from "@/features/workouts/types";

const react = vi.hoisted(() => ({ slots: [] as unknown[], next: 0 }));
vi.mock("react", () => ({
  useState(initial: unknown) {
    const at = react.next++;
    if (!(at in react.slots)) {
      react.slots[at] = typeof initial === "function" ? (initial as () => unknown)() : initial;
    }
    const set = (value: unknown) => {
      react.slots[at] =
        typeof value === "function" ? (value as (v: unknown) => unknown)(react.slots[at]) : value;
    };
    return [react.slots[at], set];
  },
  useRef(initial: unknown) {
    const at = react.next++;
    if (!(at in react.slots)) react.slots[at] = { current: initial };
    return react.slots[at];
  },
  useCallback: (fn: unknown) => fn,
  useEffect: () => {},
}));
vi.mock("@/features/workouts/tab-lock", () => ({
  useTabLock: () => ({ state: "mine", mine: { current: true }, take: () => {} }),
}));
const server = vi.hoisted(() => ({ saveChange: vi.fn(), loadWorkout: vi.fn() }));
vi.mock("@/features/workouts/actions", () => server);

const { useWorkout } = await import("@/features/workouts/use-workout");

const data = new Map<string, string>();
let failWrites = false;
let failSets = false;
vi.stubGlobal("localStorage", {
  get length() {
    return data.size;
  },
  key: (i: number) => [...data.keys()][i] ?? null,
  getItem: (k: string) => data.get(k) ?? null,
  setItem: (k: string, v: string) => {
    if (failWrites || failSets) throw new Error("QuotaExceededError");
    data.set(k, v);
  },
  removeItem: (k: string) => {
    if (failWrites) throw new Error("bloqueado");
    data.delete(k);
  },
});
vi.stubGlobal("window", { setTimeout: () => 0, clearTimeout: () => {} });
vi.stubGlobal("navigator", { onLine: true });

const workout = { session: { id: "s", notes: "" }, exercises: [], sets: [] } as unknown as Workout;
let user = 0;
let userId = "";
const render = () => {
  react.next = 0;
  // La llama la prueba, no un componente: React está sustituido arriba.
  // eslint-disable-next-line react-hooks/rules-of-hooks
  return useWorkout(userId, workout);
};
const queued = () => JSON.parse(data.get(`gympro:pendiente:${userId}:s`) ?? "[]") as Change[];
const put = (changes: Change[]) =>
  data.set(`gympro:pendiente:${userId}:s`, JSON.stringify(changes));
const change = (extra: Partial<Change>): Change => ({
  kind: "set",
  id: "serie",
  op: "op",
  base: 1,
  prior: [],
  data: {},
  ...extra,
});

beforeEach(() => {
  react.slots.length = 0;
  data.clear();
  failWrites = false;
  failSets = false;
  userId = `u${++user}`;
  server.saveChange.mockReset();
  server.loadWorkout.mockReset().mockResolvedValue(workout);
});

describe("REPRODUCE: lógica de envío y descarte", () => {
  const options = change({
    kind: "exercise",
    id: "ej",
    op: "op-ej",
    conflict: "changed",
    exercise: { id: "ej" } as Change["exercise"],
  });
  const sets = ["s1", "s2", "s3"].map((id) =>
    change({ id, op: `op-${id}`, base: 0, set: { id, exerciseRowId: "ej" } as Change["set"] }),
  );

  it("P7: descartar las opciones de un ejercicio borra sus series pendientes", async () => {
    server.saveChange.mockRejectedValue(new Error("sin red"));
    put([options, ...sets]);
    await render().discard(options);
    expect(queued()).toEqual([]);
    expect(server.saveChange).not.toHaveBeenCalled();
  });

  it("P6: «Guardar lo mío» envía forzado", async () => {
    server.saveChange.mockResolvedValue({ result: "ok", version: 9 });
    const mine = change({ conflict: "changed" });
    put([mine]);
    render().keepMine(mine);
    await render().flush();
    expect(server.saveChange.mock.calls[0][2]).toMatchObject({ force: true });
  });

  it("P5: si el envío forzado falla, se reintenta otra vez forzado", async () => {
    server.saveChange.mockRejectedValueOnce(new Error("corte")).mockResolvedValue({ result: "ok" });
    const mine = change({ conflict: "changed" });
    put([mine]);
    render().keepMine(mine);
    await render().flush();
    await render().flush();
    expect(server.saveChange.mock.calls[1][2]).toMatchObject({ force: true });
  });

  it("P5: se envía aunque no se haya podido anotar que sale", async () => {
    server.saveChange.mockRejectedValue(new Error("corte"));
    put([change({})]);
    failWrites = true;
    await render().flush();
    expect(server.saveChange).toHaveBeenCalledTimes(1);
    expect(queued()[0].sent).toBeUndefined();
  });

  it("P14: tras rendirse, otra llamada de envío vuelve a mandar", async () => {
    server.saveChange.mockResolvedValue({ result: "error", permanent: true });
    put([change({})]);
    await render().flush();
    expect(render().gaveUp).toBe(true);
    await render().flush();
    expect(server.saveChange).toHaveBeenCalledTimes(2);
  });

  it("N5: se puede descartar un envío del que no se sabe si llegó", async () => {
    server.saveChange.mockRejectedValue(new Error("se perdió la respuesta"));
    put([change({})]);
    await render().flush();
    await render().discard(queued()[0]);
    expect(queued()).toEqual([]);
  });

  it("P8: con el disco lleno el aviso desaparece al confirmar", async () => {
    server.saveChange.mockResolvedValue({ result: "ok", version: 2 });
    put([change({})]);
    failSets = true;
    await render().flush();
    expect(render().storageOk).toBe(true);
  });

  it("P6: sigue enviando lo posterior aunque haya un conflicto delante", async () => {
    server.saveChange.mockResolvedValue({ result: "ok", version: 2 });
    put([change({ conflict: "changed" }), change({ id: "otra", op: "op-2", base: 0 })]);
    await render().flush();
    expect(server.saveChange.mock.calls[0][2]).toMatchObject({ id: "otra" });
  });
});

describe("AISLAMIENTO entre las dos cuentas en el dispositivo", () => {
  it("la cola de otra cuenta no se lee, no se envía ni se borra", async () => {
    server.saveChange.mockResolvedValue({ result: "ok" });
    data.set("gympro:pendiente:otra-persona:s", JSON.stringify([change({})]));
    await render().flush();
    render().clearPending();
    expect(server.saveChange).not.toHaveBeenCalled();
    expect(data.has("gympro:pendiente:otra-persona:s")).toBe(true);
  });

  it("si la sesión abierta es de otra cuenta, lo pendiente se conserva", async () => {
    server.saveChange.mockResolvedValue({ result: "wrong_user" });
    put([change({})]);
    await render().flush();
    expect(queued()).toHaveLength(1);
  });
});
