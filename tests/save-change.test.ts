// La acción de servidor que recibe cada cambio pendiente. Solo se sustituye la
// conexión a Supabase.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { findWorkout, loadExerciseHistory, saveChange } from "@/features/workouts/actions";
import type { Change } from "@/features/workouts/queue";

const rpc = vi.hoisted(() => vi.fn());
const found = vi.hoisted(() => ({ value: { data: null as null | object, error: null as null | object } }));
vi.mock("@/lib/user-db", () => ({
  userDb: async () => ({
    user: { id: "luis" },
    supabase: {
      rpc,
      from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => found.value }) }) }),
    },
  }),
}));

const session = "33333333-3333-4333-8333-333333333333";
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
const change: Change = {
  kind: "set",
  id: "11111111-1111-4111-8111-111111111111",
  op: "22222222-2222-4222-8222-222222222222",
  base: 0,
  prior: [],
  data: SERIE,
};

beforeEach(() => rpc.mockReset());

describe("leer el historial desde una pantalla antigua", () => {
  it("no trae el historial de la cuenta que está abierta ahora", async () => {
    await expect(loadExerciseHistory("ana", session)).rejects.toThrow("otra cuenta");
    expect(rpc).not.toHaveBeenCalled();
  });
});

describe("guardar un cambio pendiente", () => {
  it("no envía nada si la sesión abierta es de otra cuenta", async () => {
    expect(await saveChange("ana", session, change)).toEqual({ result: "wrong_user" });
    expect(rpc).not.toHaveBeenCalled();
  });

  it("una serie sin peso no se reintenta sin fin: pide una decisión", async () => {
    rpc.mockResolvedValue({ data: null, error: { message: "weight_required" } });
    expect(await saveChange("luis", session, change)).toEqual({
      result: "conflict",
      reason: "weight_required",
    });
  });

  it("un fallo pasajero se queda pendiente para reintentar", async () => {
    rpc.mockResolvedValue({ data: null, error: { message: "fetch failed" } });
    expect(await saveChange("luis", session, change)).toEqual({ result: "error", permanent: false });
  });

  it.each([
    ["datos que la base de datos rechaza", "23514"],
    ["un valor imposible", "22003"],
    ["falta de permiso", "42501"],
    ["algo que ya no existe", "P0002"],
  ])("%s no se arregla reintentando", async (_, code) => {
    rpc.mockResolvedValue({ data: null, error: { message: "rechazado", code } });
    expect(await saveChange("luis", session, change)).toEqual({ result: "error", permanent: true });
  });

  it("un cambio mal formado tampoco, y no llega a la base de datos", async () => {
    expect(await saveChange("luis", session, { ...change, op: "x" })).toEqual({
      result: "error",
      permanent: true,
    });
    expect(rpc).not.toHaveBeenCalled();
  });
});

describe("entrega 1b", () => {
  it("«forzar» de una cola antigua no se reenvía a la base de datos", async () => {
    rpc.mockResolvedValue({ data: { result: "ok" }, error: null });
    await saveChange("luis", session, { ...change, force: true });
    expect(rpc.mock.calls[0][1].p_change).not.toHaveProperty("force");
  });

  it("una cola antigua con muchos antecedentes se sigue enviando", async () => {
    rpc.mockResolvedValue({ data: { result: "ok" }, error: null });
    const prior = Array.from({ length: 800 }, () => change.op);
    expect(await saveChange("luis", session, { ...change, prior })).toEqual({ result: "ok" });
  });

  it("una respuesta que no se entiende no cuenta como guardado", async () => {
    rpc.mockResolvedValue({ data: { result: "otra" }, error: null });
    expect(await saveChange("luis", session, change)).toEqual({ result: "error", permanent: false });
    rpc.mockResolvedValue({ data: null, error: null });
    expect(await saveChange("luis", session, change)).toEqual({ result: "error", permanent: false });
  });

  it("dice si un entrenamiento existe, solo a su dueño", async () => {
    found.value = { data: { id: session }, error: null };
    expect(await findWorkout("luis", session)).toBe("exists");
    found.value = { data: null, error: null };
    expect(await findWorkout("luis", session)).toBe("missing");
    await expect(findWorkout("ana", session)).rejects.toThrow("otra cuenta");
    // Un fallo al preguntar no es «no existe».
    found.value = { data: null, error: { message: "fallo" } };
    await expect(findWorkout("luis", session)).rejects.toThrow();
  });
});

describe("D04-R1: el servidor no envía a la base de datos una operación que borraría algo", () => {
  const data = {
    session_exercise_id: session,
    weight_kg: 60,
    reps: 8,
    rir: null,
    rpe: null,
    is_warmup: false,
    is_completed: true,
    completed_at: "2026-12-11T18:00:00.000Z",
    rest_ends_at: null,
  };
  const without = (field: string) =>
    Object.fromEntries(Object.entries(data).filter(([k]) => k !== field));

  it.each([
    ["serie con los datos vacíos", { data: {} }],
    ["serie sin el peso", { data: without("weight_kg") }],
    ["serie sin «hecha»", { data: without("is_completed") }],
    ["ejercicio con los datos vacíos", { kind: "exercise" as const, data: {} }],
    ["notas sin notas", { kind: "notes" as const, data: {} }],
    ["borrado de serie con datos de otra cosa", { kind: "set_delete" as const, data }],
    ["quitar con versiones conocidas ilegibles", { kind: "exercise_delete" as const, data: { known_versions: "x" } }],
  ])("%s: no se envía", async (_, extra) => {
    expect(await saveChange("luis", session, { ...change, ...extra })).toEqual({
      result: "error",
      permanent: true,
    });
    expect(rpc).not.toHaveBeenCalled();
  });
});
