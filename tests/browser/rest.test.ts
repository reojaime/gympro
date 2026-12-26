// Marcar series, descanso y pausa con la pantalla real, en un navegador real y con toques
// de dedo. Sin Chrome ni Edge fallan. No sustituye a probarlo en el iPhone: aquí no hay
// Safari ni teclado del móvil.
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { openBrowser, wait } from "./browser";

/** Separación entre toques sin querer y a propósito. */
const ACCIDENTAL = 250;
const ON_PURPOSE = 800;
/** Alturas de la pantalla: lejos de todo, donde aparece «Saltar» y justo encima de él. */
const MIDDLE = 420;
const LOW = 645;
const ABOVE = 579;

describe("descanso, doble toque y pausa en el navegador", () => {
  let browser: Awaited<ReturnType<typeof openBrowser>>;
  beforeAll(async () => {
    browser = await openBrowser();
  });
  afterAll(() => browser?.close());

  /** Entrenamiento nuevo, abierto y con el guardado ya confirmado. */
  const start = async (query = "", width?: number) => {
    await browser.offline(false);
    await browser.resize(width);
    await browser.clear();
    await browser.open(query);
    await synced();
  };
  const synced = () =>
    browser.until(() => document.querySelector("header")!.textContent!.includes("Guardado en la nube"));

  const done = (n: number) =>
    browser.run(
      (label) => document.querySelector(`[aria-label="${label}"]`)!.getAttribute("aria-pressed") === "true",
      `Completar serie ${n}`,
    );
  /** Segundos de descanso en pantalla; null si no hay cronómetro. */
  const rest = () =>
    browser.run(() => {
      const text = document.querySelector('[role="timer"]')?.textContent;
      if (!text) return null;
      if (text === "Terminado") return 0;
      return text.split(":").reduce((total, part) => total * 60 + Number(part), 0);
    });
  const resting = () => browser.until(() => document.querySelector('[role="timer"]'));
  /** Una serie tal como la tiene el servidor. */
  const saved = (n: number) =>
    browser.run(
      (at) =>
        JSON.parse(localStorage.getItem("prueba:servidor")!).sets.find(
          (s: { position: number }) => s.position === at,
        ) as {
          weight: number;
          reps: number;
          completed: boolean;
          completedAt: string | null;
          restEndsAt: string | null;
        },
      n - 1,
    );

  /** Cuántos cambios ha aplicado el servidor. */
  const applied = () =>
    browser.run(() => (JSON.parse(localStorage.getItem("prueba:aplicados") ?? "[]") as string[]).length);

  /** Centro de «Hecha» de una serie, tras dejarla a esa altura de la pantalla. */
  const check = (n: number, y = MIDDLE) =>
    browser.run(
      (label, top) => {
        const button = document.querySelector(`[aria-label="${label}"]`)!;
        const place = () => button.getBoundingClientRect();
        window.scrollBy({ top: place().top + place().height / 2 - top, behavior: "instant" });
        return { x: place().left + place().width / 2, y: place().top + place().height / 2 };
      },
      `Completar serie ${n}`,
      y,
    );
  const button = (text: string) =>
    browser.run((wanted) => {
      const found = [...document.querySelectorAll("button")].filter(
        (b) => (b.getAttribute("aria-label") ?? b.textContent!.trim()) === wanted && b.getClientRects().length,
      );
      const box = found.at(-1)!.getBoundingClientRect();
      return { x: box.left + box.width / 2, y: box.top + box.height / 2, left: box.left, top: box.top, bottom: box.bottom };
    }, text);
  /** El servidor ya tiene la serie hecha. */
  const savedDone = async (n: number) => {
    for (let i = 0; i < 100 && !(await saved(n)).completed; i++) await wait(50);
    return saved(n);
  };

  describe("marcar una serie", () => {
    beforeEach(() => start());

    it("con un toque se marca en el acto y empieza el descanso", async () => {
      await browser.tap(await check(1));
      expect(await done(1)).toBe(true);
      await resting();
      expect(await rest()).toBeGreaterThan(85);
    });

    it("abajo del todo, el segundo toque no pulsa «Saltar»", async () => {
      await browser.tapTwice(await check(8, LOW), ACCIDENTAL, "Saltar");
      expect(await done(8)).toBe(true);
      expect(await rest()).toBeGreaterThan(85);
    });

    it("el segundo toque no desmarca la misma serie", async () => {
      await browser.tapTwice(await check(3), ACCIDENTAL, "Completar serie 3");
      expect(await done(3)).toBe(true);
      expect(await rest()).toBeGreaterThan(85);
    });

    it("tampoco si cae en la otra punta del botón", async () => {
      const { x, y } = await check(3);
      await browser.tapTwice({ x: x - 24, y: y - 18 }, ACCIDENTAL, "Completar serie 3", { x: x + 24, y: y + 18 });
      expect(await done(3)).toBe(true);
    });

    it("si la pantalla sube bajo el dedo, no marca la serie siguiente", async () => {
      // El descanso taparía la fila siguiente: la pantalla sube para enseñarla.
      await start("?hechas=7");
      await browser.tapTwice(await check(8, ABOVE), ACCIDENTAL, "Completar serie 9");
      expect(await done(8)).toBe(true);
      expect(await done(9)).toBe(false);
    });

    it("tampoco si además el dedo se desvía de un lado a otro del botón", async () => {
      await start("?hechas=7");
      const { x, y } = await check(8, ABOVE);
      await browser.tapTwice({ x: x - 24, y }, ACCIDENTAL, "Completar serie 9", { x: x + 24, y });
      expect(await done(8)).toBe(true);
      expect(await done(9)).toBe(false);
    });

    it("ni si se sale un poco por abajo del botón", async () => {
      await start("?hechas=7");
      const { x, y } = await check(8, ABOVE - 14);
      await browser.tapTwice({ x, y: y + 18 }, ACCIDENTAL, "Completar serie 9", { x, y: y + 32 });
      expect(await done(8)).toBe(true);
      expect(await done(9)).toBe(false);
    });

    it("en una pantalla estrecha tampoco", async () => {
      await start("?hechas=7", 320);
      await browser.tapTwice(await check(8, ABOVE), ACCIDENTAL, "Completar serie 9");
      expect(await done(8)).toBe(true);
      expect(await done(9)).toBe(false);
    });

    it("a propósito, un rato después, sí se desmarca y se quita su descanso", async () => {
      await browser.tapTwice(await check(3), ON_PURPOSE, "Completar serie 3");
      expect(await done(3)).toBe(false);
      expect(await rest()).toBeNull();
    });

    it("dos series distintas seguidas se marcan las dos", async () => {
      const first = await check(3);
      await browser.tapTwice(first, ACCIDENTAL, "Completar serie 4", { x: first.x, y: first.y + 54 });
      expect(await done(3)).toBe(true);
      expect(await done(4)).toBe(true);
    });

    it("también si se tocan por los bordes que casi se juntan", async () => {
      const { x, y } = await check(3);
      await browser.tapTwice({ x, y: y + 18 }, ACCIDENTAL, "Completar serie 4", { x, y: y + 36 });
      expect(await done(3)).toBe(true);
      expect(await done(4)).toBe(true);
      expect(await savedDone(4)).toMatchObject({ weight: 60, reps: 8, completed: true });
    });

    it("también si la pantalla sube un poco y se toca el centro de la siguiente", async () => {
      await start("?hechas=7");
      const first = await check(8, ABOVE - 42);
      const before = await button("Completar serie 9");
      const from = Date.now();
      await browser.tap(first, from);
      await resting();
      await wait(ACCIDENTAL);
      const next = await button("Completar serie 9");
      const up = before.y - next.y;
      expect(up).toBeGreaterThan(2);
      expect(up).toBeLessThan(22);
      await browser.tap(next, from + ACCIDENTAL);
      expect(await done(8)).toBe(true);
      expect(await done(9)).toBe(true);
    });

    it("en la última, el segundo toque algo más abajo no añade un calentamiento", async () => {
      const { x, y } = await check(12);
      const warmup = await button("+ Calentamiento");
      await browser.tapTwice({ x, y: y + 18 }, ACCIDENTAL, "+ Calentamiento", { x, y: warmup.top + 3 });
      expect(await done(12)).toBe(true);
      expect(await browser.run(() => document.querySelectorAll('[aria-label^="Completar "]').length)).toBe(12);
    });

    it("al desmarcar, no marca la serie que tapaba el descanso", async () => {
      await browser.tap(await check(8));
      await resting();
      await wait(ON_PURPOSE);
      const bar = await browser.run(() => document.querySelector("[data-descanso]")!.getBoundingClientRect().top);
      const { x, y } = await check(8, bar - 32);
      // La siguiente está entera detrás de la franja.
      expect((await button("Completar serie 9")).top).toBeGreaterThanOrEqual(bar - 1);
      await browser.tapTwice({ x, y: y + 18 }, ACCIDENTAL, "Completar serie 9", { x, y: y + 38 });
      expect(await done(8)).toBe(false);
      expect(await done(9)).toBe(false);
      expect(await rest()).toBeNull();
    });

    it("varias seguidas se marcan todas, aunque cada una empuje a las de debajo", async () => {
      // Con marcas anteriores, al marcar aparece la comparación debajo de la serie.
      await start("?anterior=1");
      await check(3, 250);
      const apart = async () => (await button("Completar serie 2")).y - (await button("Completar serie 1")).y;
      const before = await apart();
      const from = Date.now();
      for (const n of [1, 2, 3, 4]) {
        await browser.tap(await button(`Completar serie ${n}`), from + n * ACCIDENTAL);
        await wait(ACCIDENTAL);
      }
      for (const n of [1, 2, 3, 4]) expect(await done(n)).toBe(true);
      expect(await apart()).toBeGreaterThan(before);
    });

    it("se guarda hecha, con sus cifras y su descanso, y sigue tras recargar", async () => {
      await browser.tapTwice(await check(3), ACCIDENTAL, "Completar serie 3");
      const set = await savedDone(3);
      expect(set).toMatchObject({ weight: 60, reps: 8, completed: true });
      expect(Date.parse(set.restEndsAt!) - Date.parse(set.completedAt!)).toBe(90_000);
      await synced();
      expect(await applied()).toBe(1);
      // Que pase un rato: si no, seguir y volver a empezar darían casi la misma cifra.
      await wait(4_000);
      await browser.reload();
      await resting();
      expect(await done(3)).toBe(true);
      const left = (Date.parse(set.restEndsAt!) - Date.now()) / 1000;
      expect(left).toBeLessThan(86);
      expect(Math.abs((await rest())! - left)).toBeLessThan(2);
    });

    it("sin conexión se marca, descansa y queda pendiente hasta que vuelve", async () => {
      await browser.offline(true);
      await browser.until(() => document.querySelector("header")!.textContent!.includes("Sin conexión"));
      await browser.tapTwice(await check(3), ACCIDENTAL, "Completar serie 3");
      expect(await done(3)).toBe(true);
      expect(await rest()).toBeGreaterThan(85);
      await browser.until(() => document.body.textContent!.includes("1 cambio pendiente"));
      expect((await saved(3)).completed).toBe(false);
      await browser.offline(false);
      expect(await savedDone(3)).toMatchObject({ weight: 60, reps: 8, completed: true });
      await synced();
      expect(await applied()).toBe(1);
    });
  });

  describe("durante el descanso", () => {
    beforeEach(async () => {
      await start();
      await browser.tap(await check(8, LOW));
      await resting();
      await wait(ON_PURPOSE);
    });

    it("«Saltar» a propósito lo quita y la serie sigue hecha", async () => {
      // Con la serie ya guardada: justo al confirmarse puede salir un aviso falso (S-04, pendiente).
      await synced();
      await browser.tap(await button("Saltar"));
      expect(await rest()).toBeNull();
      expect(await done(8)).toBe(true);
      await browser.until(() => {
        const { sets } = JSON.parse(localStorage.getItem("prueba:servidor")!);
        const set = sets.find((s: { position: number }) => s.position === 7);
        return set.completed && set.restEndsAt === null;
      });
    });

    it("dos toques en «Saltar» no tocan la serie que queda debajo", async () => {
      const skip = await button("Saltar");
      await check(9, skip.y);
      await browser.tapTwice(skip, ACCIDENTAL, "Completar serie 9");
      expect(await done(9)).toBe(false);
      expect(await rest()).toBeNull();
    });

    it("tampoco si el dedo se sale un poco del botón", async () => {
      const skip = await button("Saltar");
      await check(9, skip.y + 25);
      await browser.tapTwice({ x: skip.x, y: skip.bottom - 4 }, ACCIDENTAL, "Completar serie 9", { x: skip.x, y: skip.bottom + 10 });
      expect(await done(9)).toBe(false);
      expect(await rest()).toBeNull();
    });

    it("ni si se sale hacia la serie que asoma por encima", async () => {
      const skip = await button("Saltar");
      const above = await check(9, skip.top - 32);
      await browser.tapTwice({ x: skip.x, y: skip.top + 3 }, ACCIDENTAL, "Completar serie 9", { x: above.x, y: above.y + 19 });
      expect(await done(9)).toBe(false);
      expect(await rest()).toBeNull();
    });

    it("+15 y −15 atienden todos los toques, aunque sean seguidos", async () => {
      const before = (await rest())!;
      const more = await button("+15");
      await browser.tapTwice(more, 150, "+15");
      await browser.tap(more);
      expect((await rest())! - before).toBeGreaterThan(41);
      expect((await rest())! - before).toBeLessThanOrEqual(45);
      const less = await button("−15");
      await browser.tapTwice(less, 150, "−15");
      expect((await rest())! - before).toBeGreaterThan(10);
      expect((await rest())! - before).toBeLessThanOrEqual(15);
    });
  });

  it("al acabar avisa, y el aviso se puede cerrar", async () => {
    await start("?descanso=2");
    await browser.tap(await check(1));
    await browser.until(() => document.querySelector('[role="timer"]')?.textContent === "Terminado");
    expect(await done(1)).toBe(true);
    await browser.tap(await button("Cerrar aviso"));
    expect(await rest()).toBeNull();
    expect(await done(1)).toBe(true);
  });

  it("dos toques en «Cerrar aviso», con el dedo algo desviado, no marcan la serie de debajo", async () => {
    await start("?descanso=2");
    await browser.tap(await check(1));
    await browser.until(() => document.querySelector('[role="timer"]')?.textContent === "Terminado");
    const close = await button("Cerrar aviso");
    await check(9, close.y);
    await browser.tapTwice({ x: close.left + 6, y: close.y }, ACCIDENTAL, "Completar serie 9", { x: close.left - 5, y: close.y });
    expect(await rest()).toBeNull();
    expect(await done(9)).toBe(false);
  });

  it("con descanso 0 se marca sin cronómetro, y el segundo toque no la desmarca", async () => {
    await start("?descanso=0");
    await browser.tapTwice(await check(8, LOW), ACCIDENTAL, "Completar serie 8");
    expect(await done(8)).toBe(true);
    expect(await rest()).toBeNull();
    expect((await savedDone(8)).restEndsAt).toBeNull();
  });

  describe("en pausa", () => {
    const pause = async () => {
      await browser.run(() => document.querySelector<HTMLElement>('[aria-label="Pausar entrenamiento"]')!.click());
      await browser.until(() => document.querySelector('[aria-label="Reanudar entrenamiento"]:enabled'));
    };
    const resumed = () =>
      browser.until(() => document.querySelector('[aria-label="Pausar entrenamiento"]:enabled'));
    /** ¿Se ve entero, sin nada encima, el aviso con su botón? */
    const noticeVisible = () =>
      browser.run(() => {
        const button = [...document.querySelectorAll("button")].find((b) => b.textContent!.trim() === "Reanudar");
        const notice = button?.closest("[data-descanso]");
        if (!button || !notice) return false;
        const at = (box: DOMRect, x: number, y: number) =>
          document.elementFromPoint(box.left + box.width * x, box.top + box.height * y);
        const whole = [0.05, 0.5, 0.95].every((x) =>
          [0.1, 0.5, 0.9].every((y) => notice.contains(at(notice.getBoundingClientRect(), x, y))),
        );
        const reachable = button.contains(at(button.getBoundingClientRect(), 0.5, 0.5));
        return whole && reachable && notice.textContent!.includes("el descanso no empieza");
      });

    beforeEach(async () => {
      await start();
      await pause();
    });

    it("el aviso está siempre a la vista, en el sitio del cronómetro", async () => {
      for (const n of [1, 6, 12]) {
        await check(n);
        expect(await noticeVisible()).toBe(true);
      }
    });

    it("la serie se marca y se guarda, sin inventar un descanso ni reanudar", async () => {
      await browser.tapTwice(await check(3), ACCIDENTAL, "Completar serie 3");
      expect(await done(3)).toBe(true);
      expect(await rest()).toBeNull();
      expect(await noticeVisible()).toBe(true);
      expect(await savedDone(3)).toMatchObject({ weight: 60, reps: 8, completed: true, restEndsAt: null });
      expect(await browser.run(() => JSON.parse(localStorage.getItem("prueba:servidor")!).session.status)).toBe("paused");
    });

    it("«Reanudar» quita el aviso; la serie de antes no descansa y la siguiente sí", async () => {
      await browser.tap(await check(1));
      await browser.tap(await button("Reanudar"));
      await resumed();
      expect(await noticeVisible()).toBe(false);
      expect(await done(1)).toBe(true);
      expect(await rest()).toBeNull();
      await browser.tap(await check(2));
      await resting();
      expect(await rest()).toBeGreaterThan(85);
    });

    it("dos toques en «Reanudar» no marcan la serie que queda debajo", async () => {
      const resume = await button("Reanudar");
      await check(9, resume.y);
      await browser.tapTwice(resume, ACCIDENTAL, "Completar serie 9");
      expect(await done(9)).toBe(false);
    });

    it("sin conexión se puede marcar, y si no se puede reanudar lo dice ahí mismo", async () => {
      await browser.offline(true);
      await browser.tap(await check(1));
      expect(await done(1)).toBe(true);
      await browser.tap(await button("Reanudar"));
      await browser.until(() =>
        document.querySelector('[data-descanso] [role="alert"]')?.textContent!.includes("Sin conexión"),
      );
      expect(await noticeVisible()).toBe(true);
      await browser.offline(false);
      expect(await savedDone(1)).toMatchObject({ weight: 60, reps: 8, completed: true, restEndsAt: null });
    });
  });
});
