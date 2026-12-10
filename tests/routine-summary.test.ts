import { describe, expect, it } from "vitest";
import { targetSummary } from "../src/features/routines/summary.ts";

const item = {
  target_sets: 3,
  target_reps_min: 8,
  target_reps_max: 10,
  target_weight_kg: null,
  target_rir: null,
  target_rpe: null,
  rest_seconds: 150,
};

describe("resumen de un ejercicio en la rutina", () => {
  it("muestra el RIR junto a series y descanso", () => {
    expect(targetSummary({ ...item, target_rir: 1 })).toBe("3 × 8–10 · RIR 1 · descanso 150 s");
  });

  it("muestra RIR 0: significa llegar al fallo, no que falte el dato", () => {
    expect(targetSummary({ ...item, target_rir: 0 })).toContain("RIR 0");
  });

  it("muestra el peso y el RPE con coma decimal", () => {
    expect(targetSummary({ ...item, target_weight_kg: 62.5, target_rpe: 8.5 })).toBe(
      "3 × 8–10 · 62,5 kg · RPE 8,5 · descanso 150 s",
    );
  });

  it("no inventa lo que no está y no repite repeticiones fijas", () => {
    expect(targetSummary({ ...item, target_reps_min: 5, target_reps_max: 5, rest_seconds: 0 })).toBe(
      "3 × 5 · sin descanso",
    );
  });
});
