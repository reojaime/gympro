import { NextRequest } from "next/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { isRecentRecovery } from "@/features/auth/recovery";
import { loginSchema, newPasswordSchema } from "@/features/auth/validation";
import { getSupabaseEnv } from "@/lib/env";
import { isPublicPath } from "@/lib/routes";
import { isSameOrigin } from "@/lib/same-origin";
import { proxy } from "@/proxy";

function configure(key = "sb_publishable_valor_de_prueba") {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "http://127.0.0.1:54321");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", key);
  vi.stubEnv("NEXT_PUBLIC_SITE_URL", "http://localhost:3000");
}

function unconfigure() {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "");
  vi.stubEnv("NEXT_PUBLIC_SITE_URL", "");
}

const visit = (path: string) => proxy(new NextRequest(new URL(path, "http://localhost:3000")));

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("configuración", () => {
  it("acepta una clave pública", () => {
    configure();
    expect(getSupabaseEnv()).not.toBeNull();
  });

  it("rechaza claves secretas en variables públicas", () => {
    configure("sb_secret_valor_de_prueba");
    expect(getSupabaseEnv()).toBeNull();

    const payload = Buffer.from(JSON.stringify({ role: "service_role" })).toString("base64url");
    configure(`cabecera.${payload}.firma`);
    expect(getSupabaseEnv()).toBeNull();
  });

  it("devuelve null si falta la configuración", () => {
    unconfigure();
    expect(getSupabaseEnv()).toBeNull();
  });
});

describe("rutas protegidas", () => {
  it("solo son públicas las rutas de acceso", () => {
    expect(["/login", "/recuperar", "/auth/confirm", "/auth/logout"].every(isPublicPath)).toBe(true);
    for (const path of ["/", "/inicio", "/cambiar-contrasena", "/nueva-contrasena", "/rutinas"]) {
      expect(isPublicPath(path)).toBe(false);
    }
  });

  it.each(["/", "/inicio", "/cambiar-contrasena", "/nueva-contrasena", "/ruta-nueva"])(
    "sin sesión, %s redirige a /login",
    async (path) => {
      configure();
      const response = await visit(path);
      expect(response.headers.get("location")).toBe("http://localhost:3000/login");
    },
  );

  it("sin sesión, /login se puede visitar", async () => {
    configure();
    expect((await visit("/login")).headers.get("location")).toBeNull();
  });

  it("sin configuración, las rutas privadas siguen cerradas", async () => {
    unconfigure();
    expect((await visit("/inicio")).headers.get("location")).toBe("http://localhost:3000/login");
  });
});

describe("validación de formularios", () => {
  it("normaliza el correo", () => {
    expect(loginSchema.parse({ email: "  Ana@Example.TEST ", password: "x" }).email).toBe(
      "ana@example.test",
    );
  });

  it("rechaza correo inválido y contraseña vacía", () => {
    expect(loginSchema.safeParse({ email: "ana", password: "x" }).success).toBe(false);
    expect(loginSchema.safeParse({ email: "ana@example.test", password: "" }).success).toBe(false);
  });

  const check = (password: string, confirmation = password) =>
    newPasswordSchema.safeParse({ password, confirmation }).success;

  it("exige entre 12 caracteres y 72 bytes, y que coincidan", () => {
    expect(check("a".repeat(11))).toBe(false);
    expect(check("a".repeat(12))).toBe(true);
    expect(check("a".repeat(73))).toBe(false);
    expect(check("ñ".repeat(37))).toBe(false);
    expect(check("a".repeat(12), "b".repeat(12))).toBe(false);
  });
});

describe("recuperación frente a cambio de contraseña", () => {
  const now = 1_000_000;

  it("un enlace de recuperación reciente permite recuperar", () => {
    expect(isRecentRecovery([{ method: "recovery", timestamp: now - 60 }], now)).toBe(true);
  });

  it.each(["password", "otp", "magiclink", "invite"])("el método %s no cuenta", (method) => {
    expect(isRecentRecovery([{ method, timestamp: now }], now)).toBe(false);
  });

  it("rechaza marcas de tiempo futuras", () => {
    expect(isRecentRecovery([{ method: "recovery", timestamp: now + 3600 }], now)).toBe(false);
    expect(isRecentRecovery([{ method: "recovery", timestamp: now + 31 }], now)).toBe(false);
  });

  it("un enlace antiguo o un token sin datos no sirven", () => {
    expect(isRecentRecovery([{ method: "recovery", timestamp: now - 3600 }], now)).toBe(false);
    expect(isRecentRecovery(undefined, now)).toBe(false);
  });
});

describe("cierre de sesión y caché", () => {
  const headers = (origin?: string) =>
    new Headers({ host: "localhost:3000", ...(origin ? { origin } : {}) });

  it("solo acepta peticiones de la propia aplicación", () => {
    expect(isSameOrigin(headers("http://localhost:3000"))).toBe(true);
    expect(isSameOrigin(headers("https://atacante.example"))).toBe(false);
    expect(isSameOrigin(headers("null"))).toBe(false);
    expect(isSameOrigin(headers())).toBe(false);
  });

  it.each(["/login", "/inicio", "/auth/confirm", "/auth/logout"])(
    "%s no se guarda en caché",
    async (path) => {
      configure();
      expect((await visit(path)).headers.get("cache-control")).toBe("private, no-store");
    },
  );
});
