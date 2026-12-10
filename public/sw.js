// Service worker de GYMPRO. Sirve para una sola cosa: que la aplicación se abra
// sin Internet. NUNCA guarda páginas ni datos de una cuenta: solo la pantalla
// «sin conexión», pedida sin sesión, y los archivos del programa que necesita,
// que son iguales para todo el mundo.
const CACHE = "gympro-sin-conexion";
const PAGE = "/sin-conexion";

/** Descarga la pantalla de reserva y sus archivos. Si algo falla, queda la copia anterior. */
async function refresh() {
  const page = await fetch(PAGE, { credentials: "omit", cache: "no-store" });
  if (!page.ok || page.redirected) throw new Error("La pantalla sin conexión no ha cargado");
  const html = await page.clone().text();
  const files = [...new Set(html.match(/\/_next\/static\/[^"'\\\s<>()]+/g) ?? [])];

  const cache = await caches.open(CACHE);
  await Promise.all(
    files.map(async (file) => {
      if (await cache.match(file)) return;
      const response = await fetch(file);
      if (!response.ok) throw new Error(`No se ha podido guardar ${file}`);
      await cache.put(file, response);
    }),
  );
  // La página nueva solo se guarda cuando ya están todos sus archivos.
  await cache.put(PAGE, page);

  const keep = new Set([PAGE, ...files]);
  for (const request of await cache.keys()) {
    const url = new URL(request.url);
    if (!keep.has(url.pathname + url.search)) await cache.delete(request);
  }
}

self.addEventListener("install", (event) => {
  event.waitUntil(refresh().then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

// La aplicación lo pide al abrirse, para que la copia sea de la versión actual.
self.addEventListener("message", (event) => {
  if (event.data === "actualizar") event.waitUntil(refresh().catch(() => {}));
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  // Guardados y otros sitios: ni se miran.
  if (request.method !== "GET" || url.origin !== self.location.origin) return;

  if (request.mode === "navigate") {
    event.respondWith(navigate(request, url));
  } else if (url.pathname.startsWith("/_next/static/")) {
    event.respondWith(
      caches.match(request, { ignoreVary: true }).then((saved) => saved ?? fetch(request)),
    );
  }
});

/** Las páginas salen siempre del servidor; solo si no hay red se enseña la de reserva. */
async function navigate(request, url) {
  try {
    return await fetch(request);
  } catch (error) {
    const saved = await caches.match(PAGE, { ignoreVary: true });
    if (!saved) throw error;
    return url.pathname === PAGE ? saved : Response.redirect(new URL(PAGE, url).href);
  }
}
