// La acción de servidor que recibe cada cambio pendiente. Solo se sustituye la
// conexión a Supabase.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { loadExerciseHistory, saveChange } from "@/features/workouts/actions";
import type { Change } from "@/features/workouts/queue";

const rpc = vi.hoisted(() => vi.fn());
vi.mock("@/lib/user-db", () => ({
  userDb: async () => ({ user: { id: "luis" }, supabase: { rpc } }),
}));

const session = "33333333-3333-4333-8333-333333333333";
const change: Change = {
  kind: "set",
  id: "11111111-1111-4111-8111-111111111111",
  op: "22222222-2222-4222-8222-222222222222",
  base: 0,
  prior: [],
  data: {},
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
