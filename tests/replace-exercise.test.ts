// Cambiar el ejercicio de una rutina guardada. Solo se sustituyen Supabase y Next.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { replaceExercise } from "@/features/routines/actions";

const db = vi.hoisted(() => ({ from: vi.fn(), update: vi.fn(), eq: vi.fn(), select: vi.fn() }));
vi.mock("@/lib/user-db", () => ({
  userDb: async () => ({ supabase: { from: db.from }, user: { id: "ana" } }),
  must: (result: { data: unknown; error: unknown }) => {
    if (result.error) throw new Error("db");
    return result.data;
  },
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`redirect:${url}`);
  },
}));

const routine = "11111111-1111-4111-8111-111111111111";
const item = "22222222-2222-4222-8222-222222222222";
const exercise = "33333333-3333-4333-8333-333333333333";

function form(custom: boolean) {
  const data = new FormData();
  data.set("owner", "ana");
  data.set("routine_id", routine);
  data.set("id", item);
  data.set("exercise_id", exercise);
  data.set("custom", String(custom));
  return data;
}

beforeEach(() => {
  vi.clearAllMocks();
  db.from.mockReturnValue({ update: db.update });
  db.update.mockReturnValue({ eq: db.eq });
  db.eq.mockReturnValue({ select: db.select });
  db.select.mockResolvedValue({ data: [{ id: item }], error: null });
});

describe("cambiar el ejercicio de una rutina", () => {
  it("sustituye solo el ejercicio y borra el peso, que era del anterior", async () => {
    await expect(replaceExercise(form(false))).rejects.toThrow(
      `redirect:/rutinas/${routine}/ejercicios/${item}`,
    );
    expect(db.from).toHaveBeenCalledWith("routine_exercises");
    // Exactamente estos campos: series, repeticiones, RIR, descanso y notas no se tocan.
    expect(db.update.mock.calls[0][0]).toStrictEqual({
      exercise_id: exercise,
      custom_exercise_id: null,
      target_weight_kg: null,
    });
    expect(db.eq).toHaveBeenCalledWith("id", item);
  });

  it("también admite un ejercicio propio", async () => {
    await expect(replaceExercise(form(true))).rejects.toThrow("redirect:");
    expect(db.update.mock.calls[0][0]).toStrictEqual({
      exercise_id: null,
      custom_exercise_id: exercise,
      target_weight_kg: null,
    });
  });

  it("si ya no existe en la rutina, lo avisa en vez de fingir que se cambió", async () => {
    db.select.mockResolvedValue({ data: [], error: null });
    await expect(replaceExercise(form(false))).rejects.toThrow(
      `redirect:/rutinas/${routine}?aviso=cambiado`,
    );
  });
});
