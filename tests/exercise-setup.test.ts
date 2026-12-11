// La acción que guarda los ajustes de una máquina. Solo se sustituye la conexión.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { loadSetups, saveSetup } from "@/features/exercises/actions";
import { getSetups } from "@/features/exercises/data";

const db = vi.hoisted(() => ({
  custom: null as { id: string } | null,
  upsert: vi.fn(),
  remove: vi.fn(),
  select: vi.fn(),
}));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("@/lib/user-db", () => ({
  must: <T>({ data }: { data: T }) => data,
  userDb: async () => ({
    user: { id: "luis" },
    supabase: {
      from: (table: string) =>
        table === "custom_exercises"
          ? { select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: db.custom, error: null }) }) }) }
          : {
              select: db.select,
              upsert: db.upsert,
              delete: () => ({ eq: db.remove }),
            },
    },
  }),
}));

const exercise = "11111111-1111-4111-8111-111111111111";

beforeEach(() => {
  db.custom = null;
  db.upsert.mockReset().mockResolvedValue({ error: null });
  db.remove.mockReset().mockResolvedValue({ error: null });
});

describe("guardar los ajustes de una máquina", () => {
  it("los guarda sin espacios sobrantes en el ejercicio de la biblioteca", async () => {
    expect(await saveSetup("luis", exercise, "  Polea 8, asiento 4 ")).toEqual({
      ok: true,
      setup: "Polea 8, asiento 4",
    });
    expect(db.upsert).toHaveBeenCalledWith(
      { user_id: "luis", exercise_id: exercise, setup: "Polea 8, asiento 4" },
      { onConflict: "user_id,exercise_id" },
    );
  });

  it("en un ejercicio propio usa su columna", async () => {
    db.custom = { id: exercise };
    await saveSetup("luis", exercise, "Asiento 4");
    expect(db.upsert).toHaveBeenCalledWith(
      { user_id: "luis", custom_exercise_id: exercise, setup: "Asiento 4" },
      { onConflict: "user_id,custom_exercise_id" },
    );
  });

  it("dejarlo vacío lo borra", async () => {
    expect(await saveSetup("luis", exercise, "   ")).toEqual({ ok: true, setup: "" });
    expect(db.remove).toHaveBeenCalledWith("exercise_id", exercise);
    expect(db.upsert).not.toHaveBeenCalled();
  });

  it("no guarda nada si la sesión abierta es de otra cuenta", async () => {
    expect((await saveSetup("ana", exercise, "Polea 8")).ok).toBe(false);
    expect(db.upsert).not.toHaveBeenCalled();
  });

  it("rechaza un texto demasiado largo", async () => {
    expect((await saveSetup("luis", exercise, "x".repeat(61))).ok).toBe(false);
    expect(db.upsert).not.toHaveBeenCalled();
  });

  it("si la base de datos falla, no dice que se ha guardado", async () => {
    db.upsert.mockResolvedValue({ error: { message: "fetch failed" } });
    expect((await saveSetup("luis", exercise, "Polea 8")).ok).toBe(false);
  });
});

describe("leer los ajustes de las máquinas", () => {
  it("los da por ejercicio, sea de la biblioteca o propio", async () => {
    db.select.mockResolvedValue({
      data: [
        { exercise_id: "a", custom_exercise_id: null, setup: "Polea 8" },
        { exercise_id: null, custom_exercise_id: "b", setup: "Asiento 4" },
      ],
      error: null,
    });
    expect(await getSetups()).toEqual({ a: "Polea 8", b: "Asiento 4" });
  });

  it("si la tabla falla no rompe el entrenamiento, y no es lo mismo que no tener ninguno", async () => {
    db.select.mockResolvedValue({ data: null, error: { message: "relation does not exist" } });
    expect(await getSetups()).toBeNull();
  });

  it("una pantalla de otra cuenta no recibe los ajustes de la que está abierta", async () => {
    db.select.mockReset();
    expect(await loadSetups("ana")).toBeNull();
    expect(db.select).not.toHaveBeenCalled();
  });

  it("a su dueño sí se los da", async () => {
    db.select.mockResolvedValue({ data: [], error: null });
    expect(await loadSetups("luis")).toEqual({});
  });

  it("tampoco si la petición no llega", async () => {
    db.select.mockRejectedValue(new TypeError("fetch failed"));
    expect(await getSetups()).toBeNull();
  });
});
