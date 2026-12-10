// Fase 6.5: abrir la aplicación sin Internet.
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { beforeEach, describe, expect, it } from "vitest";

const ORIGIN = "http://localhost:3000";
const code = readFileSync(new URL("../public/sw.js", import.meta.url), "utf8");
const page = (files: string[]) =>
  `<html>${files.map((f) => `<script src="${f}"></script>`).join("")}</html>`;

type Call = { path: string; credentials?: string };

/** Navegador de mentira: ejecuta el service worker real con red y caché controlables. */
function browser() {
  const stored = new Map<string, Response>();
  const listeners = new Map<string, (event: unknown) => void>();
  const calls: Call[] = [];
  const server = new Map<string, () => Response>();
  const state = { online: true, skipped: false };

  const pathOf = (input: string | { url: string }) => {
    const url = new URL(typeof input === "string" ? input : input.url, ORIGIN);
    return url.pathname + url.search;
  };
  const cache = {
    match: async (input: string | { url: string }) => stored.get(pathOf(input))?.clone(),
    put: async (input: string, response: Response) => void stored.set(pathOf(input), response),
    keys: async () => [...stored.keys()].map((path) => ({ url: ORIGIN + path })),
    delete: async (input: { url: string }) => stored.delete(pathOf(input)),
  };

  runInNewContext(code, {
    URL,
    Response,
    caches: { open: async () => cache, match: cache.match },
    fetch: async (input: string | { url: string }, init?: { credentials?: string }) => {
      const path = pathOf(input);
      calls.push({ path, credentials: init?.credentials });
      if (!state.online) throw new TypeError("Failed to fetch");
      return server.get(path)?.() ?? new Response("no existe", { status: 404 });
    },
    self: {
      location: { origin: ORIGIN },
      addEventListener: (type: string, listener: (event: unknown) => void) =>
        listeners.set(type, listener),
      skipWaiting: async () => void (state.skipped = true),
      clients: { claim: async () => {} },
    },
  });

  /** Lanza un evento y espera a lo que el service worker deje pendiente. */
  async function dispatch(type: string, data?: unknown) {
    let waiting: Promise<unknown> = Promise.resolve();
    listeners.get(type)!({ data, waitUntil: (p: Promise<unknown>) => (waiting = p) });
    await waiting;
  }

  /** Una petición de la página. Devuelve undefined si el service worker no interviene. */
  function request(path: string, { method = "GET", mode = "cors" } = {}) {
    let answer: Promise<Response> | undefined;
    listeners.get("fetch")!({
      request: { url: new URL(path, ORIGIN).href, method, mode },
      respondWith: (r: Promise<Response>) => (answer = r),
    });
    return answer;
  }

  const deploy = (files: string[]) => {
    server.set("/sin-conexion", () => new Response(page(files)));
    for (const file of files) server.set(file, () => new Response(`código ${file}`));
  };

  return { stored, calls, server, state, dispatch, request, deploy };
}

const FILES = ["/_next/static/chunks/a.js", "/_next/static/chunks/b.css"];

describe("service worker", () => {
  let web: ReturnType<typeof browser>;
  beforeEach(async () => {
    web = browser();
    web.deploy(FILES);
    web.server.set("/inicio", () => new Response("datos privados"));
    await web.dispatch("install");
  });

  it("al instalarse guarda solo la pantalla de reserva y sus archivos", () => {
    expect([...web.stored.keys()].sort()).toEqual([...FILES, "/sin-conexion"].sort());
    expect(web.state.skipped).toBe(true);
  });

  it("pide la pantalla de reserva sin la sesión: no puede llevar datos de nadie", () => {
    expect(web.calls.find((c) => c.path === "/sin-conexion")?.credentials).toBe("omit");
  });

  it("no se instala si la pantalla de reserva no carga", async () => {
    const broken = browser();
    await expect(broken.dispatch("install")).rejects.toThrow();
    expect(broken.stored.size).toBe(0);
    expect(broken.state.skipped).toBe(false);
  });

  it("con Internet las páginas vienen del servidor y no se guardan", async () => {
    const answer = await web.request("/inicio", { mode: "navigate" });
    expect(await answer!.text()).toBe("datos privados");
    expect(web.stored.has("/inicio")).toBe(false);
  });

  it("sin Internet, abrir cualquier página lleva a la de reserva", async () => {
    web.state.online = false;
    const answer = await web.request("/entrenar/123", { mode: "navigate" });
    expect(answer!.status).toBe(302);
    expect(answer!.headers.get("location")).toBe(`${ORIGIN}/sin-conexion`);

    const saved = await web.request("/sin-conexion", { mode: "navigate" });
    expect(await saved!.text()).toContain("/_next/static/chunks/a.js");
  });

  it("sin Internet, los archivos de la pantalla de reserva salen de la copia", async () => {
    web.state.online = false;
    const answer = await web.request(FILES[0]);
    expect(await answer!.text()).toBe(`código ${FILES[0]}`);
  });

  it("no interviene en los guardados ni en las peticiones de datos", () => {
    expect(web.request("/entrenar/123", { method: "POST" })).toBeUndefined();
    expect(web.request("/inicio?_rsc=abc")).toBeUndefined();
    expect(web.request("https://otro.example/_next/static/x.js")).toBeUndefined();
  });

  it("tras una versión nueva cambia la copia y borra los archivos viejos", async () => {
    web.deploy(["/_next/static/chunks/c.js"]);
    await web.dispatch("message", "actualizar");
    expect([...web.stored.keys()].sort()).toEqual(["/_next/static/chunks/c.js", "/sin-conexion"]);
  });

  it("si la actualización falla, conserva la copia anterior", async () => {
    web.state.online = false;
    await web.dispatch("message", "actualizar");
    expect(web.stored.size).toBe(3);
  });
});
