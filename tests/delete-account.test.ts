// La acción de servidor que elimina la cuenta. Solo se sustituye la conexión a Supabase.
import type { ReactElement } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { deleteAccount } from "@/features/auth/actions";
import { DeleteAccountForm } from "@/features/auth/delete-account-form";

// El formulario se llama como función para ejecutar lo que haga al enviarse.
vi.mock("react", async (original) => ({
  ...(await original<typeof import("react")>()),
  useActionState: () => [{}, () => {}, false],
}));

const probe = vi.hoisted(() => ({
  auth: { signInWithPassword: vi.fn(), signOut: vi.fn() },
  rpc: vi.fn(),
}));
const cookieClient = vi.hoisted(() => ({ auth: { signOut: vi.fn() } }));
const redirect = vi.hoisted(() => vi.fn());
const setCookie = vi.hoisted(() => vi.fn());
vi.mock("next/headers", () => ({ cookies: async () => ({ set: setCookie }) }));

vi.mock("@supabase/supabase-js", () => ({ createClient: () => probe }));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => cookieClient }));
vi.mock("@/features/auth/session", () => ({
  requireUser: async () => ({ id: "luis", email: "luis@example.test" }),
  requireRecovery: async () => {},
}));
vi.mock("@/lib/env", () => ({
  getSupabaseEnv: () => ({ url: "http://127.0.0.1", publishableKey: "x", siteUrl: "http://localhost" }),
}));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("next/navigation", () => ({ redirect }));

const form = (fields: Record<string, string>) => {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) data.set(key, value);
  return data;
};
const good = { owner: "luis", password: "una contraseña larga", confirm: "si" };

beforeEach(() => {
  vi.clearAllMocks();
  probe.auth.signInWithPassword.mockResolvedValue({ error: null });
  probe.auth.signOut.mockResolvedValue({ error: null });
  probe.rpc.mockResolvedValue({ error: null });
  cookieClient.auth.signOut.mockResolvedValue({ error: null });
});

describe("eliminar la cuenta", () => {
  it("sin marcar la casilla no hace nada", async () => {
    const result = await deleteAccount({}, form({ owner: good.owner, password: good.password }));
    expect(result.error).toContain("casilla");
    expect(probe.rpc).not.toHaveBeenCalled();
  });

  it("con la contraseña equivocada no borra nada", async () => {
    probe.auth.signInWithPassword.mockResolvedValue({ error: { code: "invalid_credentials" } });
    const result = await deleteAccount({}, form(good));
    expect(result.error).toBe("La contraseña actual no es correcta.");
    expect(probe.rpc).not.toHaveBeenCalled();
  });

  it("borra con la sesión recién abierta, cierra la sesión y vuelve al acceso", async () => {
    await deleteAccount({}, form(good));
    expect(probe.auth.signInWithPassword).toHaveBeenCalledWith({
      email: "luis@example.test",
      password: good.password,
    });
    expect(probe.rpc).toHaveBeenCalledWith("delete_my_account");
    expect(cookieClient.auth.signOut).toHaveBeenCalledWith({ scope: "local" });
    expect(redirect).toHaveBeenCalledWith("/login?aviso=eliminada");
    // Para que la pantalla de acceso borre lo que quede de esa cuenta en el dispositivo.
    expect(setCookie).toHaveBeenCalledWith(
      "gympro-eliminada",
      "luis",
      expect.objectContaining({ httpOnly: true, sameSite: "strict", maxAge: 300 }),
    );
  });

  it("si la base de datos falla, lo dice y no cierra la sesión", async () => {
    probe.rpc.mockResolvedValue({ error: { message: "fetch failed" } });
    const result = await deleteAccount({}, form(good));
    expect(result.error).toContain("No se pudo completar");
    expect(cookieClient.auth.signOut).not.toHaveBeenCalled();
    expect(redirect).not.toHaveBeenCalled();
    expect(setCookie).not.toHaveBeenCalled();
  });
});

describe("un intento fallido no borra nada del dispositivo", () => {
  const saved: Record<string, string> = {
    "gympro:sin-conexion": "entrenamiento a medias",
    "gympro:pendiente:luis:s1": "series sin enviar",
  };
  let stored: Map<string, string>;
  beforeEach(() => {
    stored = new Map(Object.entries(saved));
    vi.stubGlobal("localStorage", {
      getItem: (key: string) => stored.get(key) ?? null,
      setItem: (key: string, value: string) => void stored.set(key, value),
      removeItem: (key: string) => void stored.delete(key),
    });
  });
  afterEach(() => void vi.unstubAllGlobals());

  it.each([
    [
      "con la contraseña equivocada",
      () => probe.auth.signInWithPassword.mockResolvedValue({ error: { code: "invalid_credentials" } }),
    ],
    ["si el servidor falla", () => probe.rpc.mockResolvedValue({ error: { message: "fetch failed" } })],
  ])("%s se conservan el entrenamiento y lo pendiente", async (_, breakIt) => {
    breakIt();
    // Lo mismo que al pulsar el botón: primero el formulario y luego el servidor.
    const view = DeleteAccountForm() as ReactElement<{ onSubmit?: (event: unknown) => void }>;
    view.props.onSubmit?.({});
    const result = await deleteAccount({}, form(good));

    expect(result.error).toBeTruthy();
    // Sin esta cookie, la pantalla de acceso no limpia nada.
    expect(setCookie).not.toHaveBeenCalled();
    expect(Object.fromEntries(stored)).toEqual(saved);
  });
});
