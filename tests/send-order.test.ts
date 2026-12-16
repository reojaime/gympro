import { describe, expect, it } from "vitest";
import { acknowledge, damagedQueue, enqueue, nextToSend, readQueue, saveQueue, type Change } from "@/features/workouts/queue";

const EXERCISE = "ejercicio-nuevo";
const change = (kind: Change["kind"], id: string, extra: Partial<Change> = {}): Change => ({
  kind,
  id,
  op: `op-${kind}-${id}`,
  base: 0,
  prior: [],
  data: {},
  ...extra,
});
const set = change("set", "s1", { set: { exerciseRowId: EXERCISE } as Change["set"] });
const order = change("order", "sesion", { data: { ids: ["otro", EXERCISE], previous: ["otro"] } });
const add = change("exercise", EXERCISE);

// En la cola, el alta puede quedar detrás (al renovarse su identificador).
describe("nada de un ejercicio nuevo sale antes que su alta", () => {
  it("una serie suya espera", () => {
    expect(nextToSend([set, add])).toBe(add);
  });

  it("un orden que lo nombra espera", () => {
    expect(nextToSend([order, add])).toBe(add);
  });

  it("con el alta ya confirmada, salen", () => {
    expect(nextToSend([set, order])).toBe(set);
    expect(nextToSend([order])).toBe(order);
  });

  it("un cambio de un ejercicio que ya existía no retiene nada", () => {
    const edit = change("exercise", EXERCISE, { base: 2 });
    expect(nextToSend([set, edit])).toBe(set);
  });

  it("con el alta pendiente de decisión, lo suyo espera y lo demás sale", () => {
    const notes = change("notes", "sesion");
    expect(nextToSend([set, { ...add, conflict: "changed" }, notes])).toBe(notes);
  });

  it("detrás de una baja, una edición rezagada no retiene las series: nada se traba", () => {
    const removal = change("exercise_delete", EXERCISE, { base: 1 });
    const stale = change("exercise", EXERCISE, { op: "op-edit", apart: true });
    expect(nextToSend([removal, stale, set])).toBe(set);
  });

  it("una serie de una cola antigua, sin copia de la fila, también espera", () => {
    const old = change("set", "s2", { data: { session_exercise_id: EXERCISE } });
    expect(nextToSend([old, add])).toBe(add);
  });
});

function alta(id: string, position: number, restSeconds: number) {
  return change("exercise", id, {
    op: `${id}-${restSeconds}`,
    exercise: {
      id, position, restSeconds, exerciseId: id, name: id, loadType: "external",
      targetSets: null, repsMin: null, repsMax: null, targetWeight: null,
      targetRir: null, targetRpe: null, notes: "", version: 0,
    },
    data: {
      exercise_id: id, rest_seconds: restSeconds, target_sets: null,
      target_reps_min: null, target_reps_max: null, target_weight_kg: null,
      target_rir: null, target_rpe: null, notes: "",
    },
  });
}

function device(session: string) {
  const records = new Map<string, string>();
  let blocked = false;
  const storage: Storage = {
    get length() { return records.size; },
    key: (index) => [...records.keys()][index] ?? null,
    clear: () => records.clear(),
    getItem: (key) => records.get(key) ?? null,
    setItem: (key, value) => {
      if (blocked) throw new Error("Sin espacio");
      records.set(key, value);
    },
    removeItem: (key) => records.delete(key),
  };
  const read = () => readQueue("user", session, storage)!;
  const save = (queue: Change[]) => expect(saveQueue("user", session, queue, storage)).toBe(!blocked);
  const edit = (entry: Change) => save(enqueue(read(), entry));

  const key = "gympro:pendiente:user:" + session;
  return {
    read, save, edit,
    block: (value: boolean) => { blocked = value; },
    raw: () => JSON.parse(records.get(key)!) as Change[],
    replace: (entries: (Change | null)[]) => records.set(key, JSON.stringify(entries)),
    damaged: () => damagedQueue("user", session, storage),
  };
}

it.each([false, true])("2525 conserva el orden B y C al editar C y B (fallo de escritura: %s)", (fail) => {
  const session = `2525-${fail}`;
  const { read, save, edit, block } = device(session);
  edit(alta("B", 1, 120));
  edit(alta("C", 2, 120));
  edit(alta("C", 2, 60));
  block(fail);
  edit(alta("B", 1, 90));
  block(false);
  if (fail) save(read());

  const queue = read();
  expect(queue.map((c) => c.op)).toEqual(["B-90", "C-60"]);
  const first = nextToSend(queue)!;
  expect(first.op).toBe("B-90");
  save(acknowledge(queue, first, 1));
  expect(nextToSend(read())?.op).toBe("C-60");
});

it.each(["entre lectura y escritura", "almacenamiento lleno"])(
  "2525 aparta el original y conserva B antes de C con una entrada ilegible (%s)",
  (mode) => {
    const { read, save, edit, block, raw, replace, damaged } = device(mode);
    edit(alta("B", 1, 120));
    edit(alta("C", 2, 120));
    edit(alta("C", 2, 60));
    const broken = [...raw(), null];
    if (mode === "almacenamiento lleno") {
      replace(broken);
      block(true);
      edit(alta("B", 1, 90));
      expect(raw()).toEqual(broken);
      block(false);
      save(read());
    } else {
      const next = enqueue(read(), alta("B", 1, 90));
      replace(broken);
      save(next);
    }
    expect(damaged()).toBe(JSON.stringify(broken));
    expect(raw().map((c) => c.op)).toEqual(["B-90", "C-60"]);
    const first = nextToSend(read())!;
    expect(first.op).toBe("B-90");
    save(acknowledge(read(), first, 1));
    expect(nextToSend(read())?.op).toBe("C-60");
  },
);

it.each([false, true])("conserva el conflicto sobrevenido sin perder la edición local (otra alta: %s)", (extra) => {
  const { read, save, edit, block, raw, replace } = device("conflicto-" + extra);
  const c = alta("C", 2, 60);
  edit(c);
  block(true);
  edit(alta("B", 1, 90));
  block(false);
  const conflict = { ...c, sent: true, conflict: "changed" };
  replace(extra ? [conflict, alta("D", 3, 80)] : [conflict]);
  const recovered = read();
  expect(recovered[0]).toEqual(conflict);
  expect(nextToSend(recovered)?.id).not.toBe("C");
  save(recovered);
  expect(raw()).toEqual([...recovered]);
  expect(raw().at(-1)?.op).toBe("B-90");

  // Ahora sí se ha visto el conflicto y se decide corregirlo con otra operación.
  const correction = { ...c, op: "corregida", base: 2 };
  save(read().map((entry) => entry.op === c.op ? correction : entry));
  expect(nextToSend(read())).toEqual(correction);
});

it("una corrección ya resuelta en disco no reaparece al recuperar la escritura", () => {
  const { read, save, edit, block, raw, replace } = device("resuelto");
  edit({ ...alta("C", 2, 60), sent: true, conflict: "changed" });
  block(true);
  edit(alta("B", 1, 90));
  block(false);
  replace([]);
  save(read());
  expect(raw().map((entry) => entry.op)).toEqual(["B-90"]);
});

it("si C se envió mientras se editaba C en memoria, la nueva edición espera separada", () => {
  const { read, save, edit, block, raw, replace } = device("misma-fila");
  const c = alta("C", 2, 60);
  edit(c);
  block(true);
  edit(alta("C", 2, 90));
  block(false);
  const conflict = { ...c, sent: true, conflict: "changed" };
  replace([conflict]);
  save(read());
  expect(raw()).toEqual([conflict, { ...alta("C", 2, 90), apart: true }]);
  expect(nextToSend(read())).toBeUndefined();
});

it("si solo cambia sent en disco, conserva el rechazo local de esa operación", () => {
  const { read, save, edit, block, raw, replace } = device("rechazo-local");
  const c = alta("C", 2, 60);
  edit(c);
  block(true);
  save([{ ...c, sent: true, conflict: "changed" }]);
  block(false);
  replace([{ ...c, sent: true }]);
  save(read());
  expect(raw()).toEqual([{ ...c, sent: true, conflict: "changed" }]);
});
