// Aislamiento entre las dos cuentas con pantallas antiguas, cambio de cuenta y
// cambios sin enviar. Datos inventados; se sustituyen Supabase, Next, los hooks de
// React y el navegador. El recorrido en un navegador real se prueba aparte.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const hooks = vi.hoisted(() => ({
  slots: [] as unknown[],
  next: 0,
  effects: [] as (() => void)[],
}));
vi.mock("react", async (original) => ({
  ...(await original<typeof import("react")>()),
  useState(initial: unknown) {
    const at = hooks.next++;
    if (!(at in hooks.slots)) hooks.slots[at] = initial;
    return [hooks.slots[at], (value: unknown) => (hooks.slots[at] = value)];
  },
  useEffect: (effect: () => void) => void hooks.effects.push(effect),
  useSyncExternalStore: (_subscribe: unknown, read: () => unknown) => read(),
}));

/** Todo lo que llega al servidor, y de ello, lo que escribe. */
const touched = vi.hoisted(() => [] as string[]);
const written = vi.hoisted(() => [] as string[]);
const ROW = vi.hoisted(() => "cccccccc-cccc-4ccc-8ccc-cccccccccccc");
const supabase = vi.hoisted(() => {
  const chain: unknown = new Proxy(
    {},
    {
      get: (_, key) =>
        key === "then"
          ? (done: (value: unknown) => void) => done({ data: [{ id: ROW }], error: null })
          : () => {
              if (["insert", "update", "delete", "upsert"].includes(String(key))) {
                written.push(String(key));
              }
              return chain;
            },
    },
  );
  const note = (what: string, result: unknown, writes = false) => {
    touched.push(what);
    if (writes) written.push(what);
    return result;
  };
  const ok = { data: { user: { id: "B" } }, error: null };
  return {
    from: (table: string) => {
      if (table !== "workout_sessions" || !deleted.gone) return note(table, chain);
      const none: unknown = new Proxy(
        {},
        {
          get: (_, key) =>
            key === "then"
              ? (done: (value: unknown) => void) => {
                  deleted.asked();
                  done({ data: null, error: null });
                }
              : () => none,
        },
      );
      return note(table, none);
    },
    rpc: (name: string) => note(name, Promise.resolve({ data: true, error: null }), true),
    auth: {
      signInWithPassword: vi.fn(async () => ok),
      exchangeCodeForSession: vi.fn(async () => ok),
      signOut: vi.fn(async () => ({ error: null })),
      updateUser: vi.fn(async () => note("updateUser", { error: null }, true)),
      getClaims: vi.fn(async () => ({ data: { claims: { sub: "B" } }, error: null })),
    },
  };
});
const session = vi.hoisted(() => ({ user: { id: "B", email: "b@example.test" } as null | object }));
/** ¿Sigue en el servidor el entrenamiento por el que se pregunta? */
const deleted = vi.hoisted(() => ({ gone: false, asked: () => {} }));
vi.mock("@/lib/user-db", () => ({
  userDb: async () => ({ supabase, user: session.user }),
  must: (result: { data: unknown }) => result.data,
}));
vi.mock("@/features/auth/session", () => ({
  getUser: async () => session.user,
  requireUser: async () => session.user,
  requireRecovery: async () => {},
}));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => supabase }));
vi.mock("@supabase/supabase-js", () => ({ createClient: () => supabase }));
vi.mock("@supabase/ssr", () => ({
  createServerClient: () => ({
    auth: { getClaims: async () => ({ data: { claims: { sub: "B" } } }) },
  }),
}));
vi.mock("@/lib/env", () => ({
  getSupabaseEnv: () => ({ url: "http://127.0.0.1", publishableKey: "x", siteUrl: "http://localhost" }),
}));
vi.mock("@/features/workouts/data", () => ({}));
vi.mock("@/features/exercises/data", () => ({ getSetups: async () => ({}) }));
const jar = vi.hoisted(() => ({
  values: new Map<string, string>(),
  set: vi.fn(),
  delete: vi.fn(),
}));
vi.mock("next/headers", () => ({
  cookies: async () => ({
    set: jar.set,
    delete: jar.delete,
    get: (name: string) =>
      jar.values.has(name) ? { name, value: jar.values.get(name)! } : undefined,
    getAll: () => [...jar.values].map(([name, value]) => ({ name, value })),
  }),
}));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
const router = vi.hoisted(() => ({ replace: vi.fn(), refresh: vi.fn(), push: vi.fn() }));
/** El entrenamiento que tiene a la vista la pantalla que se prueba. */
const screen = vi.hoisted(() => ({ workout: null as unknown }));
vi.mock("@/features/workouts/use-workout", () => ({
  useWorkout: () => ({
    workout: screen.workout,
    tab: "mine",
    queue: [],
    lock: () => {},
    clearPending: () => {},
  }),
}));
vi.mock("next/navigation", () => ({
  redirect: (path: string) => {
    throw new Error(`redirect:${path}`);
  },
  useRouter: () => router,
}));

const data = new Map<string, string>();
const storage = {
  get length() {
    return data.size;
  },
  key: (i: number) => [...data.keys()][i] ?? null,
  getItem: (k: string) => data.get(k) ?? null,
  setItem: (k: string, v: string) => void data.set(k, v),
  removeItem: (k: string) => void data.delete(k),
};
const page = { cookie: "" };
const listeners = new Map<string, (event: { preventDefault: () => void }) => void>();
const dialogs = { confirm: vi.fn(() => true), alert: vi.fn() };
vi.stubGlobal("localStorage", storage);
vi.stubGlobal("document", page);
vi.stubGlobal("window", {
  setTimeout: (run: () => void) => (run(), 0),
  clearTimeout: () => {},
  addEventListener: (name: string, run: (event: { preventDefault: () => void }) => void) =>
    void listeners.set(name, run),
  removeEventListener: (name: string) => void listeners.delete(name),
  confirm: dialogs.confirm,
  alert: dialogs.alert,
});
vi.stubGlobal("navigator", { onLine: true });

const snapshots = await import("@/features/offline/snapshot");
const { applyServerRender, isElsewhere, loadSnapshot, saveSnapshot } = snapshots;
const { saveQueue } = await import("@/features/workouts/queue");
const { readAccountMark } = await import("@/features/auth/account-mark");
const { LogoutForm, PendingList } = await import("@/features/workouts/pending");

type Node = { type: unknown; props: Record<string, unknown> };
function elements(node: unknown): Node[] {
  if (Array.isArray(node)) return node.flatMap(elements);
  if (!node || typeof node !== "object" || !("props" in node)) return [];
  const element = node as Node;
  return [element, ...elements(element.props.children)];
}
/** Vuelve a pintar un componente conservando su estado. */
function render<T>(component: () => T) {
  hooks.next = 0;
  hooks.effects.length = 0;
  return component();
}
const snapshot = (userId: string, id: string) => ({
  userId,
  workout: { session: { id, status: "active" }, exercises: [], sets: [] },
  history: { bests: [], sessions: [] },
  library: [],
});
/** La cookie que dice de quién es la sesión de este navegador. */
const mark = (value: string | null) => {
  page.cookie = value === null ? "otra=1" : `otra=1; gympro-cuenta=${value}`;
};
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
/** El servidor solo admite identificadores de entrenamiento bien formados. */
const pendingKey = "gympro:pendiente:A:dddddddd-dddd-4ddd-8ddd-dddddddddddd";
const onePending = JSON.stringify([{ kind: "set", id: "x", op: "y", base: 0, prior: [], data: SERIE }]);
let renders = 0;
/** `seen`: la marca que llevaba la petición; por defecto, la de ahora. */
const serverRender = (userId: string, sessionId: string | null, seen = readAccountMark()) =>
  applyServerRender(`r${renders++}`, userId, sessionId, undefined, seen);
const stuck = {
  ...storage,
  setItem: () => {
    throw new Error("lleno");
  },
} as unknown as Storage;
const change = { kind: "set" as const, id: "x", op: "y", base: 0, prior: [], data: SERIE };
let memory: [string, string][] = [];
/** Cambios que el navegador no dejó guardar. Se limpian al acabar cada prueba. */
const onlyHere = (userId: string, sessionId: string) => {
  memory.push([userId, sessionId]);
  saveQueue(userId, sessionId, [change], stuck);
};
const leave = () => {
  let asked = false;
  listeners.get("beforeunload")?.({ preventDefault: () => (asked = true) });
  return asked;
};

beforeEach(() => {
  vi.clearAllMocks();
  data.clear();
  jar.values.clear();
  listeners.clear();
  touched.length = 0;
  written.length = 0;
  memory = [];
  hooks.slots.length = 0;
  session.user = { id: "B", email: "b@example.test" };
  deleted.gone = false;
  deleted.asked = () => {};
  mark(null);
});

afterEach(() => {
  for (const [userId, sessionId] of memory) saveQueue(userId, sessionId, []);
  vi.restoreAllMocks();
  vi.stubGlobal("navigator", { onLine: true });
});

describe("una respuesta anterior al cambio de cuenta no se aplica", () => {
  it("la respuesta atrasada de A no vuelve a activar A ni borra la copia de B", () => {
    mark("B");
    serverRender("B", "s-b");
    saveSnapshot(snapshot("B", "s-b") as never);

    serverRender("A", "s-a");

    expect(isElsewhere("B")).toBe(false);
    expect(loadSnapshot()).not.toBeNull();
  });

  it("tras cerrar sesión, una respuesta atrasada no recupera la cuenta", () => {
    mark("A");
    serverRender("A", "s-a");
    snapshots.closeAccount();
    mark("");

    serverRender("A", "s-a");

    expect(isElsewhere("A")).toBe(true);
  });

  it("al entrar de verdad con otra cuenta, sí se aplica", () => {
    mark("A");
    serverRender("A", "s-a");
    mark("B");
    serverRender("B", null);
    expect(isElsewhere("A")).toBe(true);
    expect(isElsewhere("B")).toBe(false);
  });

  it("sin la marca (sesión abierta antes de publicar) se aplica y queda apuntada", () => {
    serverRender("A", "s-a");
    expect(isElsewhere("B")).toBe(true);
    expect(readAccountMark()).toBe("A");
  });

  it("una respuesta de la primera vez que entró A no borra la copia de cuando A volvió", () => {
    mark("A.1");
    serverRender("A", null);
    mark("B.2");
    serverRender("B", null);
    mark("A.3");
    serverRender("A", "s-a2");
    saveSnapshot(snapshot("A", "s-a2") as never);

    serverRender("A", null, "A.1");

    expect(loadSnapshot()).not.toBeNull();
  });

  it("una respuesta sin marca no se aplica después de un inicio de sesión de verdad", () => {
    mark("A.3");
    serverRender("A", "s-a");
    saveSnapshot(snapshot("A", "s-a") as never);
    serverRender("A", null, null);
    expect(loadSnapshot()).not.toBeNull();
  });

  it("entrar en otra pestaña bloquea aunque su página aún no se haya pintado", () => {
    mark("A.1");
    serverRender("A", null);
    mark("B.2");
    expect(isElsewhere("A")).toBe(true);
  });

  it("si el dispositivo no deja apuntar la cuenta, quien ha entrado no se queda fuera", () => {
    mark("A.1");
    serverRender("A", null);
    snapshots.closeAccount();
    mark("A.2");
    vi.spyOn(storage, "setItem").mockImplementation(() => {
      throw new Error("lleno");
    });
    serverRender("A", null);
    expect(isElsewhere("A")).toBe(false);
  });

  it("sin poder leer el dispositivo, la marca sigue bloqueando a la otra cuenta", () => {
    mark("B.2");
    vi.spyOn(storage, "getItem").mockImplementation(() => {
      throw new Error("bloqueado");
    });
    expect(isElsewhere("A")).toBe(true);
    expect(isElsewhere("B")).toBe(false);
  });
});

describe("pantallas antiguas de A con B dentro", () => {
  const loseAccountToB = () => {
    mark("B");
    serverRender("B", "s-b");
  };

  const loadedList = () => {
    data.set(pendingKey, onePending);
    mark("A");
    serverRender("A", "s-a");
    render(() => PendingList({ userId: "A" }));
    hooks.effects.forEach((run) => run());
    return render(() => PendingList({ userId: "A" }));
  };
  const press = async (list: unknown, label: string) =>
    (elements(list).find((e) => e.props.children === label)!.props.onClick as () => Promise<void>)();
  const list = () => render(() => PendingList({ userId: "A" }));
  /** Lista de A cuyo entrenamiento ya no existe, con lo pendiente a la vista. */
  const reviewed = async () => {
    session.user = { id: "A", email: "a@example.test" };
    deleted.gone = true;
    await press(loadedList(), "Descartar");
    return list();
  };

  it("la lista de pendientes de A que ya estaba a la vista deja de enseñarse", () => {
    expect(elements(loadedList()).length).toBeGreaterThan(0);
    loseAccountToB();
    expect(render(() => PendingList({ userId: "A" }))).toBeNull();
  });

  it("si la cuenta cambia mientras se espera el turno de la pestaña, no se descarta", async () => {
    const shown = await reviewed();
    vi.stubGlobal("navigator", {
      onLine: true,
      locks: {
        request: async (_: string, __: unknown, run: (lock: object) => unknown) => {
          loseAccountToB();
          return run({});
        },
      },
    });

    await press(shown, "Sí, descartarlo todo");

    expect(data.has(pendingKey)).toBe(true);
    expect(dialogs.alert).not.toHaveBeenCalled();
  });

  it("si la cuenta cambia mientras se pregunta al servidor, no se enseña ni se descarta", async () => {
    deleted.asked = loseAccountToB;

    expect(await reviewed()).toBeNull();
    expect(data.has(pendingKey)).toBe(true);
    expect(dialogs.alert).not.toHaveBeenCalled();
  });

  it("si la cuenta cambia mientras se pregunta por el cierre, no se borra la copia de B", () => {
    data.set(pendingKey, onePending);
    mark("A");
    serverRender("A", "s-a");
    const form = render(() => LogoutForm({ userId: "A" }));
    dialogs.confirm.mockImplementationOnce(() => {
      loseAccountToB();
      saveSnapshot(snapshot("B", "s-b") as never);
      return true;
    });
    let stopped = false;

    form.props.onSubmit({ preventDefault: () => (stopped = true) });

    expect(stopped).toBe(true);
    expect(loadSnapshot()).not.toBeNull();
  });

  it("un «Descartar» pulsado justo al cambiar de cuenta no borra nada", async () => {
    data.set(pendingKey, onePending);
    mark("A");
    serverRender("A", "s-a");
    render(() => PendingList({ userId: "A" }));
    hooks.effects.forEach((run) => run());
    const list = render(() => PendingList({ userId: "A" }));
    const button = elements(list).find((e) => e.props.children === "Descartar")!;

    loseAccountToB();
    await (button.props.onClick as () => Promise<void>)();

    expect(data.has(pendingKey)).toBe(true);
  });

  it("«Cerrar sesión» de un Perfil antiguo de A no toca nada", () => {
    loseAccountToB();
    saveSnapshot(snapshot("B", "s-b") as never);
    const form = render(() => LogoutForm({ userId: "A" }));
    let stopped = false;

    form.props.onSubmit({ preventDefault: () => (stopped = true) });

    expect(stopped).toBe(true);
    expect(loadSnapshot()).not.toBeNull();
    expect(dialogs.alert).toHaveBeenCalledOnce();
  });

  it("«Cerrar sesión» propio sigue funcionando y dice de quién es", () => {
    mark("A");
    serverRender("A", "s-a");
    const form = render(() => LogoutForm({ userId: "A" }));
    let stopped = false;

    form.props.onSubmit({ preventDefault: () => (stopped = true) });

    expect(stopped).toBe(false);
    expect(isElsewhere("A")).toBe(true);
    const owner = elements(form).find((e) => e.props.name === "owner")!;
    expect(owner.props.value).toBe("A");
  });

  it("con cambios sin enviar, cerrar sesión no los borra", () => {
    data.set(pendingKey, onePending);
    mark("A");
    serverRender("A", "s-a");
    const form = render(() => LogoutForm({ userId: "A" }));

    form.props.onSubmit({ preventDefault: () => {} });

    expect(dialogs.confirm).toHaveBeenCalledOnce();
    expect(data.get(pendingKey)).toBe(onePending);
  });
});

describe("la ruta de cierre de sesión exige el dueño de la pantalla", () => {
  const logout = async (owner: string | null) => {
    const { POST } = await import("@/app/auth/logout/route");
    return POST(
      new NextRequest("http://localhost/auth/logout", {
        method: "POST",
        headers: { origin: "http://localhost", host: "localhost" },
        body: new URLSearchParams(owner === null ? {} : { owner }),
      }),
    );
  };

  it.each([null, "A"])("con dueño %s y B dentro no cierra nada", async (owner) => {
    jar.values.set("gympro-cuenta", "B");
    jar.values.set("sb-x-auth-token", "v");
    const response = await logout(owner);
    expect(supabase.auth.signOut).not.toHaveBeenCalled();
    expect(jar.delete).not.toHaveBeenCalled();
    expect(jar.set).not.toHaveBeenCalled();
    expect(response.headers.get("location")).toBe("http://localhost/inicio?aviso=otra-cuenta");
  });

  it("si la marca dice A pero la sesión es de B, no cierra", async () => {
    jar.values.set("gympro-cuenta", "A.1");
    await logout("A");
    expect(supabase.auth.signOut).not.toHaveBeenCalled();
    expect(jar.delete).not.toHaveBeenCalled();
  });

  it("sin poder preguntar de quién es la sesión, cierra igualmente", async () => {
    jar.values.set("gympro-cuenta", "A.1");
    jar.values.set("sb-x-auth-token", "v");
    supabase.auth.getClaims.mockRejectedValueOnce(new Error("sin red"));
    await logout("A");
    expect(jar.delete).toHaveBeenCalledWith("sb-x-auth-token");
  });

  it("con su dueño cierra y deja apuntado que no hay nadie", async () => {
    jar.values.set("gympro-cuenta", "B.2");
    jar.values.set("sb-x-auth-token", "v");
    const response = await logout("B");
    expect(supabase.auth.signOut).toHaveBeenCalledOnce();
    expect(jar.delete).toHaveBeenCalledWith("sb-x-auth-token");
    expect(jar.set).toHaveBeenCalledWith("gympro-cuenta", "", expect.anything());
    expect(response.headers.get("location")).toBe("http://localhost/login");
  });
});

// Cada acción que escribe, con datos válidos, llamada desde la pantalla de `owner`.
type Call = (owner: string | null) => Promise<unknown>;
const form = (owner: string | null, fields: Record<string, string> = {}) => {
  const out = new FormData();
  if (owner !== null) out.set("owner", owner);
  for (const [key, value] of Object.entries(fields)) out.set(key, value);
  return out;
};
const profile = await import("@/features/profile/actions");
const exercises = await import("@/features/exercises/actions");
const routines = await import("@/features/routines/actions");
const imports = await import("@/features/routines/import/actions");
const workouts = await import("@/features/workouts/actions");
const auth = await import("@/features/auth/actions");
const { MUSCLES, EQUIPMENT, LOAD_TYPES } = await import("@/features/exercises/catalog");

const ids = { id: ROW, routine_id: ROW };
const passwords = { password: "una contraseña larga", confirmation: "una contraseña larga" };
const imported = {
  routine_id: ROW,
  name: "r",
  notes: "",
  new_exercises: [],
  days: [{ name: "d", exercises: [] }],
};
const send =
  <T>(action: (data: FormData) => T, fields: Record<string, string>): Call =>
  async (owner) =>
    action(form(owner, fields));
const submit =
  <T>(action: (state: never, data: FormData) => T, fields: Record<string, string>): Call =>
  async (owner) =>
    action({} as never, form(owner, fields));

const WRITES: Record<string, Call> = {
  "profile.saveProfile": submit(profile.saveProfile, { display_name: "x" }),
  "profile.setTheme": send(profile.setTheme, { theme: "light" }),
  "exercises.toggleFavorite": send(exercises.toggleFavorite, { id: ROW }),
  "exercises.saveSetup": async (owner) => exercises.saveSetup(owner as string, ROW, "x"),
  "exercises.saveExercise": submit(exercises.saveExercise, {
    id: ROW,
    name: "a",
    primary_muscle: Object.keys(MUSCLES)[0],
    equipment: Object.keys(EQUIPMENT)[0],
    load_type: Object.keys(LOAD_TYPES)[0],
  }),
  "exercises.setExerciseArchived": send(exercises.setExerciseArchived, { id: ROW }),
  "routines.createRoutine": submit(routines.createRoutine, { id: ROW, name: "r" }),
  "routines.updateRoutine": submit(routines.updateRoutine, {
    id: ROW,
    name: "r",
    notes: "",
    updated_at: "t",
  }),
  "routines.setRoutineArchived": send(routines.setRoutineArchived, ids),
  "routines.deleteRoutine": send(routines.deleteRoutine, ids),
  "routines.duplicateRoutine": send(routines.duplicateRoutine, { ...ids, new_id: ROW }),
  "routines.addDay": send(routines.addDay, ids),
  "routines.renameDay": send(routines.renameDay, { ...ids, name: "d" }),
  "routines.deleteDay": send(routines.deleteDay, ids),
  "routines.moveDay": send(routines.moveDay, { ...ids, direction: "up" }),
  "routines.addExercise": send(routines.addExercise, {
    ...ids,
    item_id: ROW,
    day_id: ROW,
    exercise_id: ROW,
  }),
  "routines.updateExercise": submit(routines.updateExercise, {
    ...ids,
    target_sets: "3",
    target_reps_min: "8",
    target_reps_max: "10",
    target_weight_kg: "",
    rest_seconds: "90",
    target_rir: "",
    target_rpe: "",
    notes: "",
    updated_at: "t",
  }),
  "routines.replaceExercise": send(routines.replaceExercise, { ...ids, exercise_id: ROW }),
  "routines.removeExercise": send(routines.removeExercise, ids),
  "routines.moveExercise": send(routines.moveExercise, { ...ids, day_id: ROW, direction: "up" }),
  "imports.importRoutine": async (owner) => imports.importRoutine(owner as string, imported),
  "workouts.startWorkout": send(workouts.startWorkout, { session_id: ROW }),
  "workouts.setWorkoutStatus": async (owner) =>
    workouts.setWorkoutStatus(owner as string, ROW, "paused"),
  "workouts.saveChange": async (owner) =>
    workouts.saveChange(owner as string, ROW, {
      kind: "notes",
      id: ROW,
      op: ROW,
      base: 0,
      prior: [],
      data: { notes: "" },
    }),
  "workouts.deleteWorkout": send(workouts.deleteWorkout, { session_id: ROW }),
  "auth.changePassword": submit(auth.changePassword, { current: "anterior", ...passwords }),
  "auth.deleteAccount": submit(auth.deleteAccount, { password: "anterior", confirm: "si" }),
  "auth.resetPassword": submit(auth.resetPassword, passwords),
};

/** Acciones que solo leen, o que se usan sin sesión. */
const OTHERS = [
  "exercises.loadSetups",
  "workouts.loadWorkout",
  "workouts.loadExerciseHistory",
  "workouts.findWorkout",
  "auth.signIn",
  "auth.requestPasswordReset",
  "auth.confirmEmailLink",
];

describe("ninguna acción escribe desde una pantalla de otra cuenta", () => {
  const run = async (call: Call, owner: string | null) => {
    try {
      await call(owner);
    } catch (error) {
      if (!(error as Error).message.startsWith("redirect:")) throw error;
    }
  };
  const reached = () => touched.length + jar.set.mock.calls.length;
  const writes = () => written.length + jar.set.mock.calls.length;

  it("están todas las acciones de la aplicación", () => {
    const modules = { profile, exercises, routines, imports, workouts, auth };
    const exported = Object.entries(modules).flatMap(([name, module]) =>
      Object.entries(module)
        .filter(([, value]) => typeof value === "function")
        .map(([action]) => `${name}.${action}`),
    );
    expect(exported.sort()).toEqual([...Object.keys(WRITES), ...OTHERS].sort());
  });

  it.each(Object.entries(WRITES))("%s", async (_, call) => {
    await run(call, null);
    await run(call, "A");
    expect(reached()).toBe(0);
    // Control: desde su propia pantalla sí escribe.
    await run(call, "B");
    expect(writes()).toBeGreaterThan(0);
  });

  it("cada formulario que envía algo dice de quién es la pantalla", () => {
    const files = (folder: string): string[] =>
      readdirSync(folder, { withFileTypes: true }).flatMap((entry) =>
        entry.isDirectory() ? files(join(folder, entry.name)) : [join(folder, entry.name)],
      );
    const without = files("src")
      // Los de entrar, recuperar y confirmar son de antes de tener sesión.
      .filter((file) => file.endsWith(".tsx") && !/confirm|login-form|recovery-form/.test(file))
      .flatMap((file) =>
        (readFileSync(file, "utf8").match(/<form\b[\s\S]*?<\/form>/g) ?? [])
          .filter((block) => /action=\{|method="post"/.test(block))
          .filter((block) => !/<OwnerField|name=\{OWNER_FIELD\}/.test(block))
          .map(() => file),
      );
    expect(without).toEqual([]);
  });
});

describe("la marca de la cuenta del navegador", () => {
  it("cada entrada deja una marca distinta", async () => {
    await expect(
      auth.signIn({}, form(null, { email: "b@example.test", password: "x" })),
    ).rejects.toThrow("redirect:/inicio");
    await expect(
      auth.signIn({}, form(null, { email: "b@example.test", password: "x" })),
    ).rejects.toThrow("redirect:/inicio");
    const [first, second] = jar.set.mock.calls;
    expect(first).toEqual(["gympro-cuenta", expect.stringMatching(/^B\../), expect.objectContaining({ httpOnly: false })]);
    expect(second[1]).not.toBe(first[1]);
  });

  it("al eliminar la cuenta queda vacía", async () => {
    await expect(
      auth.deleteAccount({}, form("B", { password: "x", confirm: "si" })),
    ).rejects.toThrow("redirect:");
    expect(jar.set).toHaveBeenCalledWith("gympro-cuenta", "", expect.anything());
  });

  it("el intermediario no la escribe: una petición atrasada podría pisar la de ahora", async () => {
    const { proxy } = await import("@/proxy");
    const response = await proxy(new NextRequest("http://localhost/inicio"));
    expect(response.cookies.get("gympro-cuenta")).toBeUndefined();
  });

  it("«Continuar» no cambia la marca de quien ya la tiene bien", async () => {
    jar.values.set("gympro-cuenta", "B.2");
    const { GET } = await import("@/app/auth/continuar/route");
    await GET(new NextRequest("http://localhost/auth/continuar"));
    expect(jar.set).not.toHaveBeenCalled();
  });

  it.each([
    [{ id: "B" }, /^B\../, "/inicio"],
    [null, /^$/, "/login"],
  ])("«Continuar» la pone de acuerdo con la sesión de verdad (%j)", async (user, value, to) => {
    session.user = user;
    const { GET } = await import("@/app/auth/continuar/route");
    const response = await GET(new NextRequest("http://localhost/auth/continuar"));
    expect(jar.set).toHaveBeenCalledWith("gympro-cuenta", expect.stringMatching(value), expect.anything());
    expect(response.headers.get("location")).toBe(`http://localhost${to}`);
  });
});

describe("cambios que solo están en la memoria de la pestaña", () => {
  const guard = async (userId: string) => {
    const { AccountGuard } = await import("@/features/auth/account-guard");
    const tree = render(() => AccountGuard({ userId, children: "contenido" }));
    hooks.effects.forEach((effect) => effect());
    return elements(tree);
  };
  it("al cambiar de cuenta la parte privada se oculta sin desmontarse", async () => {
    mark("B");
    serverRender("B", null);
    const tree = await guard("A");
    const content = tree.find((e) => e.props.children === "contenido")!;
    expect(content.props.hidden).toBe(true);
  });

  it("con la cuenta propia se ve", async () => {
    mark("A");
    serverRender("A", null);
    const tree = await guard("A");
    expect(tree.find((e) => e.props.children === "contenido")!.props.hidden).toBe(false);
  });

  const elsewhere = async () => {
    const { ElsewhereNotice } = await import("@/features/offline/elsewhere-notice");
    const tree = render(() => ElsewhereNotice());
    hooks.effects.forEach((effect) => effect());
    return JSON.stringify(tree);
  };

  it("el aviso no invita a recargar, y el navegador pregunta antes de salir", async () => {
    mark("B");
    serverRender("B", null);
    await guard("A");
    expect(leave()).toBe(false);
    expect(await elsewhere()).toContain("/auth/continuar");

    onlyHere("A", "s-mem");
    expect(leave()).toBe(true);
    const text = await elsewhere();
    expect(text).not.toContain("/auth/continuar");
    expect(text).toContain("No cierres ni recargues esta pestaña");
  });

  it("también pregunta en la pantalla sin conexión, que no tiene la parte privada", async () => {
    onlyHere("A", "s-mem");
    await elsewhere();
    expect(leave()).toBe(true);
  });

  it("confirmar el cierre solo perdona lo de esa cuenta, y solo en ese momento", async () => {
    await guard("B");
    const { allowLeave } = await import("@/features/auth/leaving");
    let now = 1000;
    vi.spyOn(Date, "now").mockImplementation(() => now);
    onlyHere("B", "s-b");
    allowLeave("B");
    expect(leave()).toBe(false);
    now += 10_000;
    expect(leave()).toBe(true);

    onlyHere("A", "s-a");
    allowLeave("B");
    expect(leave()).toBe(true);
  });
});

describe("el borrador de una rutina importada es de quien lo empezó", () => {
  const work = { userId: "A", routineId: ROW, draft: { days: [] }, choices: {} };

  it("abrir la importación con B no borra el de A", async () => {
    const { loadDraft, storeDraft } = await import("@/features/routines/import/draft");
    storeDraft("A", work as never, storage as unknown as Storage);
    expect(loadDraft("B", storage as unknown as Storage)).toBeNull();
    storeDraft("B", null, storage as unknown as Storage);
    expect(loadDraft("A", storage as unknown as Storage)).toEqual(work);
  });

  it("uno guardado por la versión anterior se recupera, y el ajeno no se toca", async () => {
    const { loadDraft, storeDraft } = await import("@/features/routines/import/draft");
    data.set("gympro:importar", JSON.stringify(work));
    expect(loadDraft("B", storage as unknown as Storage)).toBeNull();
    storeDraft("B", null, storage as unknown as Storage);
    expect(loadDraft("A", storage as unknown as Storage)).toEqual(work);
    storeDraft("A", null, storage as unknown as Storage);
    expect(loadDraft("A", storage as unknown as Storage)).toBeNull();
  });

  it("al eliminar la cuenta se borra también", async () => {
    const { forgetAccount } = await import("@/features/offline/forget");
    const { storeDraft } = await import("@/features/routines/import/draft");
    storeDraft("A", work as never, storage as unknown as Storage);
    forgetAccount("A", storage as unknown as Storage, storage as unknown as Storage);
    expect([...data.keys()].filter((key) => key.startsWith("gympro:importar"))).toEqual([]);
  });
});

describe("una pantalla antigua no toca la copia del entrenamiento actual", () => {
  const BEFORE = "2026-12-10T18:00:00+00:00";
  const AFTER = "2026-12-11T18:00:00+00:00";
  const copy = (id: string, startedAt: string, status = "active", notes = "") => ({
    ...snapshot("A", id),
    workout: { session: { id, status, startedAt, notes, name: id }, exercises: [], sets: [] },
  });
  const keep = (value: ReturnType<typeof copy>) => saveSnapshot(value as never);
  const kept = () => loadSnapshot()?.workout.session.id ?? null;

  it("guardar un entrenamiento ya cerrado no borra la copia de otro", () => {
    keep(copy("nuevo", AFTER));
    keep(copy("antiguo", BEFORE, "completed"));
    expect(kept()).toBe("nuevo");
    keep(copy("nuevo", AFTER, "completed"));
    expect(kept()).toBeNull();
  });

  it("un entrenamiento anterior que se vuelve a montar no sustituye al nuevo", () => {
    keep(copy("nuevo", AFTER));
    expect(keep(copy("antiguo", BEFORE))).toBe(false);
    expect(kept()).toBe("nuevo");
    expect(keep(copy("nuevo", AFTER, "paused", "al día"))).toBe(true);
    expect(loadSnapshot()?.workout.session.notes).toBe("al día");
    expect(keep(copy("siguiente", "2026-12-12T18:00:00+00:00"))).toBe(true);
    expect(kept()).toBe("siguiente");
  });

  /** «Cancelar entrenamiento» y «Sí, cancelarlo» en la pantalla de ese entrenamiento. */
  const clickCancel = async () => {
    const { Logger } = await import("@/features/workouts/logger");
    const open = () => {
      const outer = Logger({ userId: "A", initial: screen.workout, history: { bests: [], sessions: [] }, library: [] } as never) as unknown as {
        type: (props: unknown) => unknown;
        props: unknown;
      };
      return elements(outer.type(outer.props));
    };
    const click = (label: string) => {
      const button = render(open).find((e) => e.props.children === label)!;
      return (button.props.onClick as () => unknown)();
    };
    click("Cancelar entrenamiento");
    click("Sí, cancelarlo");
  };
  const cancelFrom = async (id: string) => {
    session.user = { id: "A", email: "a@example.test" };
    screen.workout = copy(id, BEFORE).workout;
    await clickCancel();
    await vi.waitFor(() => expect(router.replace).toHaveBeenCalled());
  };

  it("cerrar el antiguo cuando ya hay uno nuevo no borra la copia del nuevo", async () => {
    mark("A.3");
    keep(copy("nuevo", AFTER));
    await cancelFrom(ROW);
    expect(kept()).toBe("nuevo");
  });

  it("cerrar un entrenamiento borra su propia copia y lleva al resumen", async () => {
    mark("A.3");
    keep(copy(ROW, BEFORE));
    await cancelFrom(ROW);
    expect(kept()).toBeNull();
    await vi.waitFor(() => expect(router.replace).toHaveBeenCalledWith(`/entrenar/${ROW}?fin=1`));
  });

  it.each(["B.2", "A.9", ""])("si al llegar la respuesta la cuenta es otra entrada (%s), no navega", async (next) => {
    mark("A.3");
    keep(copy(ROW, BEFORE));
    const rpc = vi.spyOn(supabase, "rpc").mockImplementationOnce(() => {
      mark(next);
      return Promise.resolve({ data: true, error: null });
    });
    session.user = { id: "A", email: "a@example.test" };
    screen.workout = copy(ROW, BEFORE).workout;
    await clickCancel();
    await vi.waitFor(() => expect(rpc).toHaveBeenCalled());
    await new Promise((done) => setTimeout(done, 20));
    expect(router.replace).not.toHaveBeenCalled();
    expect(router.refresh).not.toHaveBeenCalled();
  });

  it("una respuesta que llevaba marca no se aplica si la marca desaparece", () => {
    mark("B.2");
    serverRender("B", "s-b");
    saveSnapshot(snapshot("B", "s-b") as never);
    mark(null);
    serverRender("A", null, "A.1");
    expect(data.get("gympro:cuenta")).toBe("B");
    expect(data.has("gympro:sin-conexion")).toBe(true);
    expect(readAccountMark()).toBeNull();
  });
});
