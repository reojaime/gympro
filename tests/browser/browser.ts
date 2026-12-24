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

export const browserPath = [
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/usr/bin/google-chrome",
].find((path) => existsSync(path));

/** Pantalla del iPhone 15 Pro con las barras del navegador. */
const SCREEN = { width: 393, height: 759 };
export const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export type Point = { x: number; y: number };

async function serve() {
  const server = await createViteServer({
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
  await server.listen();
  return server;
}

export async function openBrowser() {
  const profile = mkdtempSync(join(tmpdir(), "gympro-navegador-"));
  const server = await serve();
  const child = spawn(browserPath!, [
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
  const address = await new Promise<string>((resolve, reject) => {
    let output = "";
    child.once("error", reject);
    child.once("exit", () => reject(new Error(`El navegador no ha arrancado: ${output}`)));
    child.stderr.on("data", (part) => {
      output += part;
      const found = output.match(/DevTools listening on (ws:\S+)/);
      if (found) resolve(found[1]);
    });
  });

  const socket = new WebSocket(address);
  await new Promise((resolve) => socket.addEventListener("open", resolve, { once: true }));
  const waiting = new Map<number, (message: { result?: unknown; error?: unknown }) => void>();
  socket.addEventListener("message", ({ data }) => {
    const message = JSON.parse(String(data));
    waiting.get(message.id)?.(message);
    waiting.delete(message.id);
  });
  let last = 0;
  let sessionId: string | undefined;
  const send = <T = unknown>(method: string, params: object = {}) =>
    new Promise<T>((resolve, reject) => {
      const id = ++last;
      waiting.set(id, ({ result, error }) =>
        error ? reject(new Error(`${method}: ${JSON.stringify(error)}`)) : resolve(result as T),
      );
      socket.send(JSON.stringify({ id, method, params, sessionId }));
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
    for (const end = Date.now() + 8_000; Date.now() < end; await wait(20)) {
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
    tap: (point: Point) => touch(point, Date.now() / 1000),
    /**
     * Dos toques separados `gap` ms. La hora va en el propio toque: aunque el equipo
     * vaya cargado, para la página están separados exactamente eso. Devuelve el botón que
     * había bajo el segundo: así consta que la prueba ha dado donde quería.
     */
    async tapTwice(first: Point, gap: number, second = first) {
      const at = Date.now() / 1000;
      await touch(first, at);
      await wait(gap);
      const under = await run(({ x, y }) => {
        const button = document.elementFromPoint(x, y)?.closest("button");
        return button ? (button.getAttribute("aria-label") ?? button.textContent) : null;
      }, second);
      await touch(second, at + gap / 1000);
      return under;
    },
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
    async reload() {
      await run(() => void document.body.setAttribute("data-antes", ""));
      await send("Page.reload");
      await until(() => document.querySelector("body:not([data-antes]) [data-entreno]"));
    },
    async screenshot() {
      const { data } = await send<{ data: string }>("Page.captureScreenshot", { format: "png" });
      return Buffer.from(data, "base64");
    },
    async close() {
      const closed = new Promise((resolve) => child.once("exit", resolve));
      sessionId = undefined;
      await send("Browser.close").catch(() => child.kill());
      await closed;
      socket.close();
      await server.close();
      rmSync(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
    },
  };
}
