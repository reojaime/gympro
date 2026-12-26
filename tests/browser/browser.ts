// Navegador real sin dependencias nuevas: el Chrome o Edge ya instalado, con un perfil
// temporal y sin salida a Internet, manejado por su protocolo de depuración. La página
// la sirve el Vite que trae Vitest.
import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { createViteServer } from "vitest/node";

const root = fileURLToPath(new URL("../..", import.meta.url));
const doubles = fileURLToPath(new URL("./doubles.tsx", import.meta.url));

const browserPath = [
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  `${process.env.LOCALAPPDATA}/Google/Chrome/Application/chrome.exe`,
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "C:/Program Files/Microsoft/Edge/Application/msedge.exe",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/usr/bin/google-chrome",
].find((path) => existsSync(path));

/** Pantalla del iPhone 15 Pro con las barras del navegador. */
const SCREEN = { width: 393, height: 759 };
export const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export type Point = { x: number; y: number };

type Cleanup = (() => unknown)[];

/** Nada se espera sin límite: si algo se cuelga, falla, lo dice y se cierra lo demás. */
const limit = <T>(promise: Promise<T>, what: string, ms = 15_000) =>
  Promise.race([
    promise,
    new Promise<never>((_, reject) => {
      setTimeout(() => reject(new Error(`${what}: sin respuesta en ${ms / 1000} s`)), ms).unref();
    }),
  ]);

async function serve(cleanup: Cleanup) {
  const created = createViteServer({
    root,
    configFile: false,
    // Sin leer archivos .env: aquí no hacen falta y podrían tener valores reales.
    envDir: false,
    appType: "mpa",
    logLevel: "error",
    cacheDir: join(root, "node_modules/.vite/navegador"),
    server: { host: "127.0.0.1", port: 0, ws: false, watch: null },
    resolve: { alias: { "@": join(root, "src") } },
    optimizeDeps: {
      entries: ["tests/browser/page.tsx"],
      include: ["react", "react-dom/client", "react/jsx-dev-runtime", "lucide-react"],
    },
    plugins: [
      {
        name: "dobles",
        enforce: "pre",
        resolveId: (source) =>
          /^next\/(navigation|link)$|(^|\/)actions$/.test(source) ? doubles : undefined,
      },
    ],
  });
  const server = await limit(created, "Preparar el servidor de pruebas");
  cleanup.push(() => limit(server.close(), "Cerrar el servidor de pruebas", 5_000));
  await limit(server.listen(), "Arrancar el servidor de pruebas");
  return server;
}

export async function openBrowser() {
  // Omitirlas en silencio daría por buena una pantalla que nadie ha probado.
  if (!browserPath) throw new Error("Estas pruebas necesitan Chrome o Edge instalado.");
  // Lo que se abre se cierra, también si falla a medio arrancar. En orden inverso.
  const cleanup: Cleanup = [];
  const close = async () => {
    const failed: unknown[] = [];
    // Que falle un paso no deja sin hacer los demás.
    for (let step = cleanup.pop(); step; step = cleanup.pop()) {
      try {
        await step();
      } catch (error) {
        failed.push(error);
      }
    }
    if (failed.length) throw new AggregateError(failed, "No se ha podido cerrar todo.");
  };
  try {
    return { ...(await launch(browserPath, cleanup)), close };
  } catch (error) {
    // Interesa por qué no arrancó, no lo que falle al recoger.
    await close().catch(() => {});
    throw error;
  }
}

async function launch(path: string, cleanup: Cleanup) {
  const profile = mkdtempSync(join(tmpdir(), "gympro-navegador-"));
  cleanup.push(() => rmSync(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }));
  const server = await serve(cleanup);
  const child = spawn(path, [
    "--headless=new",
    "--remote-debugging-port=0",
    `--user-data-dir=${profile}`,
    "--no-first-run",
    "--no-default-browser-check",
    "--disable-background-networking",
    "--disable-component-update",
    "--disable-sync",
    "--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1",
    "about:blank",
  ]);
  const exited = new Promise((resolve) => child.once("exit", resolve).once("error", resolve));
  cleanup.push(async () => {
    child.kill();
    await limit(exited, "Cerrar el navegador", 5_000);
  });
  const started = new Promise<string>((resolve, reject) => {
    let output = "";
    child.once("error", reject);
    child.once("exit", () => reject(new Error(`El navegador no ha arrancado: ${output}`)));
    child.stderr.on("data", (part) => {
      output += part;
      const found = output.match(/DevTools listening on (ws:\S+)/);
      if (found) resolve(found[1]);
    });
  });

  const socket = new WebSocket(await limit(started, "Arrancar el navegador", 20_000));
  cleanup.push(() => socket.close());
  const opened = new Promise((resolve, reject) => {
    socket.addEventListener("open", resolve, { once: true });
    socket.addEventListener("error", () => reject(new Error("No se ha podido conectar con el navegador.")), { once: true });
  });
  await limit(opened, "Conectar con el navegador");
  const waiting = new Map<number, (message: { result?: unknown; error?: unknown }) => void>();
  // Si se corta, lo que esperaba respuesta falla en vez de quedarse esperando.
  socket.addEventListener("close", () => {
    for (const answer of waiting.values()) answer({ error: "conexión cerrada" });
    waiting.clear();
  });
  socket.addEventListener("message", ({ data }) => {
    const message = JSON.parse(String(data));
    waiting.get(message.id)?.(message);
    waiting.delete(message.id);
  });
  let last = 0;
  let sessionId: string | undefined;
  const send = <T = unknown>(method: string, params: object = {}) => {
    const answered = new Promise<T>((resolve, reject) => {
      if (socket.readyState !== WebSocket.OPEN) return reject(new Error(`${method}: conexión cerrada`));
      const id = ++last;
      waiting.set(id, ({ result, error }) =>
        error ? reject(new Error(`${method}: ${JSON.stringify(error)}`)) : resolve(result as T),
      );
      socket.send(JSON.stringify({ id, method, params, sessionId }));
    });
    return limit(answered, method);
  };

  // Por las buenas, para que cierre también sus procesos y suelte el perfil.
  cleanup.push(async () => {
    sessionId = undefined;
    await limit(send("Browser.close").then(() => exited), "Cerrar el navegador", 5_000).catch(() => {});
  });

  const { targetId } = await send<{ targetId: string }>("Target.createTarget", { url: "about:blank" });
  ({ sessionId } = await send<{ sessionId: string }>("Target.attachToTarget", { targetId, flatten: true }));
  await send("Emulation.setDeviceMetricsOverride", { ...SCREEN, deviceScaleFactor: 3, mobile: true });
  await send("Emulation.setTouchEmulationEnabled", { enabled: true });
  await send("Network.enable");

  const evaluate = async <T>(expression: string) => {
    const { result, exceptionDetails } = await send<{
      result: { value: T };
      exceptionDetails?: { exception?: { description?: string }; text: string };
    }>("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
    if (exceptionDetails) {
      throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
    }
    return result.value;
  };
  /** Ejecuta la función en la página. Solo puede usar sus argumentos. */
  const run = <A extends unknown[], R>(fn: (...args: A) => R, ...args: A) =>
    evaluate<Awaited<R>>(`(${fn})(...${JSON.stringify(args)})`);

  /** Espera a que la condición se cumpla en la página (también mientras carga). */
  const until = async (condition: () => unknown) => {
    for (const end = Date.now() + 15_000; Date.now() < end; await wait(20)) {
      if (await evaluate<boolean>(`Boolean((${condition})())`).catch(() => false)) return;
    }
    throw new Error(`No se ha cumplido: ${condition}`);
  };

  const touch = async (point: Point, at: number) => {
    await send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [point], timestamp: at });
    await send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [], timestamp: at + 0.03 });
  };

  return {
    run,
    until,
    /** Un toque de dedo. */
    tap: (point: Point, at = Date.now()) => touch(point, at / 1000),
    /**
     * Dos toques separados `gap` ms, el segundo sobre `under` (su nombre o su texto). La
     * hora va en el propio toque: para la página están separados exactamente eso, aunque el
     * equipo vaya cargado y haya que esperar más a que la pantalla cambie.
     */
    async tapTwice(first: Point, gap: number, under: string, second = first) {
      const at = Date.now() / 1000;
      await touch(first, at);
      await wait(gap);
      let found: string | null = null;
      for (const end = Date.now() + 5_000; Date.now() < end; await wait(20)) {
        found = await run(({ x, y }) => {
          const button = document.elementFromPoint(x, y)?.closest("button");
          return button ? (button.getAttribute("aria-label") ?? button.textContent) : null;
        }, second);
        if (found === under) return touch(second, at + gap / 1000);
      }
      throw new Error(`Bajo el segundo toque debía estar «${under}» y está «${found}».`);
    },
    resize: (width = SCREEN.width) =>
      send("Emulation.setDeviceMetricsOverride", { ...SCREEN, width, deviceScaleFactor: 3, mobile: true }),
    offline: (offline: boolean) =>
      send("Network.emulateNetworkConditions", {
        offline,
        latency: 0,
        downloadThroughput: -1,
        uploadThroughput: -1,
      }),
    async open(query = "") {
      const url = new URL(`tests/browser/index.html${query}`, server.resolvedUrls!.local[0]);
      await send("Page.navigate", { url: url.href });
      await until(() => document.querySelector("[data-entreno]") && document.fonts.status === "loaded");
    },
    /** Borra lo guardado, ya sin página: así nada de la prueba anterior escribe después. */
    async clear() {
      await send("Page.navigate", { url: "about:blank" });
      const { origin } = new URL(server.resolvedUrls!.local[0]);
      await send("Storage.clearDataForOrigin", { origin, storageTypes: "local_storage" });
    },
    async reload() {
      await run(() => void document.body.setAttribute("data-antes", ""));
      await send("Page.reload");
      await until(() => document.querySelector("body:not([data-antes]) [data-entreno]"));
    },
    async screenshot() {
      const { data } = await send<{ data: string }>("Page.captureScreenshot", { format: "png" });
      return Buffer.from(data, "base64");
    },
  };
}
