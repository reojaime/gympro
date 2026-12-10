// Fase 6.3: política de seguridad del contenido (CSP).
import { NextRequest } from "next/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { contentSecurityPolicy } from "@/lib/csp";
import { proxy } from "@/proxy";

const directives = (policy: string) =>
  new Map(policy.split("; ").map((d) => [d.split(" ")[0], d.split(" ").slice(1)]));

describe("política de contenido", () => {
  const policy = directives(contentSecurityPolicy("abc123", false));

  it("solo ejecuta los scripts marcados con el código de esa visita", () => {
    expect(policy.get("script-src")).toEqual(["'self'", "'nonce-abc123'", "'strict-dynamic'"]);
  });

  it("no deja cargar ni enviar nada a otros sitios", () => {
    expect(policy.get("default-src")).toEqual(["'self'"]);
    expect(policy.get("connect-src")).toEqual(["'self'"]);
    expect(policy.get("form-action")).toEqual(["'self'"]);
    expect(policy.get("base-uri")).toEqual(["'self'"]);
    expect(policy.get("object-src")).toEqual(["'none'"]);
    expect(policy.get("frame-ancestors")).toEqual(["'none'"]);
  });

  it("eval solo se permite en desarrollo", () => {
    expect(contentSecurityPolicy("abc123", false)).not.toContain("unsafe-eval");
    expect(contentSecurityPolicy("abc123", true)).toContain("'unsafe-eval'");
  });
});

describe("proxy", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });
  const visit = async (path: string) => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "");
    const response = await proxy(new NextRequest(new URL(path, "http://localhost:3000")));
    return response.headers;
  };
  const nonceOf = (headers: Headers) =>
    /'nonce-([^']+)'/.exec(headers.get("content-security-policy") ?? "")?.[1];

  it("pone la política en las páginas y en las redirecciones", async () => {
    for (const path of ["/login", "/inicio"]) {
      expect(nonceOf(await visit(path))).toBeTruthy();
    }
  });

  it("usa un código distinto en cada visita", async () => {
    expect(nonceOf(await visit("/login"))).not.toBe(nonceOf(await visit("/login")));
  });

  it("le pasa a la página la misma política, para que marque sus scripts", async () => {
    const headers = await visit("/login");
    expect(headers.get("x-middleware-request-content-security-policy")).toBe(
      headers.get("content-security-policy"),
    );
  });
});
