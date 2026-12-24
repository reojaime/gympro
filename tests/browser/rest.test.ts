// Marcar series, descanso y pausa con la pantalla real, en un navegador real y con toques
// de dedo. Sin navegador instalado se omiten (Vitest lo dice). No sustituye a probarlo en
// el iPhone: aquí no hay Safari ni teclado del móvil.
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { browserPath, openBrowser, wait } from "./browser";

/** Separación entre toques sin querer y a propósito. */
const ACCIDENTAL = 250;
const ON_PURPOSE = 800;
/** Alturas de la pantalla: lejos de todo, donde aparece «Saltar» y justo encima de él. */
const MIDDLE = 420;
const LOW = 645;
const ABOVE = 579;

describe.skipIf(!browserPath)("descanso, doble toque y pausa en el navegador", () => {
  let browser: Awaited<ReturnType<typeof openBrowser>>;
  beforeAll(async () => {
    browser = await openBrowser();
  });
  afterAll(() => browser?.close());

  /** Entrenamiento nuevo, abierto y con el guardado ya confirmado. */
  const start = async (query = "") => {
    await browser.offline(false);
    await browser.open(query);
    await browser.run(() => localStorage.clear());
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
        JSON.parse(localStorage.getItem("prueba:servidor")!).sets[at] as {
          weight: number;
          reps: number;
          completed: boolean;
          completedAt: string | null;
          restEndsAt: string | null;
        },
      n - 1,
    );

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
        (b) => b.textContent!.trim() === wanted && b.getClientRects().length,
      );
      const box = found.at(-1)!.getBoundingClientRect();
      return { x: box.left + box.width / 2, y: box.top + box.height / 2 };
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
      expect(await browser.tapTwice(await check(8, LOW), ACCIDENTAL)).toBe("Saltar");
      expect(await done(8)).toBe(true);
      expect(await rest()).toBeGreaterThan(85);
    });

    it("el segundo toque no desmarca la misma serie", async () => {
      expect(await browser.tapTwice(await check(3), ACCIDENTAL)).toBe("Completar serie 3");
      expect(await done(3)).toBe(true);
      expect(await rest()).toBeGreaterThan(85);
    });

    it("tampoco si cae en la otra punta del botón", async () => {
      const { x, y } = await check(3);
      const under = await browser.tapTwice({ x: x - 24, y: y - 18 }, ACCIDENTAL, { x: x + 24, y: y + 18 });
      expect(under).toBe("Completar serie 3");
      expect(await done(3)).toBe(true);
    });

    it("si la pantalla sube bajo el dedo, no marca la serie siguiente", async () => {
      // El descanso taparía la fila siguiente: la pantalla sube para enseñarla.
      await start("?hechas=7");
      expect(await browser.tapTwice(await check(8, ABOVE), ACCIDENTAL)).toBe("Completar serie 9");
      expect(await done(8)).toBe(true);
      expect(await done(9)).toBe(false);
    });

    it("a propósito, un rato después, sí se desmarca y se quita su descanso", async () => {
      expect(await browser.tapTwice(await check(3), ON_PURPOSE)).toBe("Completar serie 3");
      expect(await done(3)).toBe(false);
      expect(await rest()).toBeNull();
    });

    it("dos series distintas seguidas se marcan las dos", async () => {
      const first = await check(3);
      const under = await browser.tapTwice(first, ACCIDENTAL, { x: first.x, y: first.y + 54 });
      expect(under).toBe("Completar serie 4");
      expect(await done(3)).toBe(true);
      expect(await done(4)).toBe(true);
    });

    it("se guarda hecha, con sus cifras y su descanso, y sigue tras recargar", async () => {
      await browser.tapTwice(await check(3), ACCIDENTAL);
      const set = await savedDone(3);
      expect(set).toMatchObject({ weight: 60, reps: 8, completed: true });
      expect(Date.parse(set.restEndsAt!) - Date.parse(set.completedAt!)).toBe(90_000);
      await browser.reload();
      await resting();
      expect(await done(3)).toBe(true);
      expect(await rest()).toBeLessThanOrEqual(90);
    });

    it("sin conexión se marca, descansa y queda pendiente hasta que vuelve", async () => {
      await browser.offline(true);
      await browser.until(() => document.querySelector("header")!.textContent!.includes("Sin conexión"));
      expect(await browser.tapTwice(await check(3), ACCIDENTAL)).toBe("Completar serie 3");
      expect(await done(3)).toBe(true);
      expect(await rest()).toBeGreaterThan(85);
      await browser.until(() => document.body.textContent!.includes("1 cambio pendiente"));
      expect((await saved(3)).completed).toBe(false);
      await browser.offline(false);
      expect(await savedDone(3)).toMatchObject({ weight: 60, reps: 8, completed: true });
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
      await browser.tap(await button("Saltar"));
      expect(await rest()).toBeNull();
      expect(await done(8)).toBe(true);
      await browser.until(() => {
        const set = JSON.parse(localStorage.getItem("prueba:servidor")!).sets[7];
        return set.completed && set.restEndsAt === null;
      });
    });

    it("dos toques en «Saltar» no tocan la serie que queda debajo", async () => {
      const skip = await button("Saltar");
      await check(9, skip.y);
      expect(await browser.tapTwice(skip, ACCIDENTAL)).toBe("Completar serie 9");
      expect(await done(9)).toBe(false);
      expect(await rest()).toBeNull();
    });

    it("+15 y −15 atienden todos los toques, aunque sean seguidos", async () => {
      const before = (await rest())!;
      const more = await button("+15");
      await browser.tapTwice(more, 150);
      await browser.tap(more);
      expect((await rest())! - before).toBeGreaterThan(41);
      expect((await rest())! - before).toBeLessThanOrEqual(45);
      const less = await button("−15");
      await browser.tapTwice(less, 150);
      expect((await rest())! - before).toBeGreaterThan(10);
      expect((await rest())! - before).toBeLessThanOrEqual(15);
    });
  });

  it("al acabar avisa, y el aviso se puede cerrar", async () => {
    await start("?descanso=2");
    await browser.tap(await check(1));
    await browser.until(() => document.querySelector('[role="timer"]')?.textContent === "Terminado");
    expect(await done(1)).toBe(true);
    const close = await browser.run(() => {
      const box = document.querySelector('[aria-label="Cerrar aviso"]')!.getBoundingClientRect();
      return { x: box.left + box.width / 2, y: box.top + box.height / 2 };
    });
    await browser.tap(close);
    expect(await rest()).toBeNull();
    expect(await done(1)).toBe(true);
  });

  it("con descanso 0 se marca sin cronómetro, y el segundo toque no la desmarca", async () => {
    await start("?descanso=0");
    expect(await browser.tapTwice(await check(8, LOW), ACCIDENTAL)).toBe("Completar serie 8");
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
        const box = button.getBoundingClientRect();
        const top = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
        return notice.textContent!.includes("el descanso no empieza") && button.contains(top);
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
      await browser.tapTwice(await check(3), ACCIDENTAL);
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
      expect(await browser.tapTwice(resume, ACCIDENTAL)).toBe("Completar serie 9");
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
