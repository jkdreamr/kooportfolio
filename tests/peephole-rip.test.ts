// The one interaction: a single press on the "o" (touch, mouse, key or an
// assistive "activate") rips the page, with no second input. Driven through
// the controller's real event handlers on a stand-in button.
import { beforeEach, describe, expect, it, vi } from "vitest";

type Handler = (e: Record<string, unknown>) => void;

function fakeBrowser({ reducedMotion = false } = {}) {
  const noop = () => {};
  const g = globalThis as Record<string, unknown>;
  const win = {
    addEventListener: noop,
    removeEventListener: noop,
    dispatchEvent: () => true,
    setTimeout: (fn: () => void, ms: number) => setTimeout(fn, ms),
    clearTimeout: (id: number) => clearTimeout(id),
    devicePixelRatio: 3,
  };
  const assign = vi.fn();
  Object.assign(g, {
    window: win,
    innerWidth: 390,
    innerHeight: 844,
    scrollY: 0,
    location: { pathname: "/", assign },
    history: { pushState: noop },
    document: {
      addEventListener: noop,
      removeEventListener: noop,
      hidden: false,
      fonts: { ready: new Promise(noop) },
      querySelector: () => null,
      documentElement: { classList: { add: noop, remove: noop }, style: { getPropertyValue: () => "", setProperty: noop }, dataset: {} },
    },
    matchMedia: () => ({ matches: reducedMotion }),
    localStorage: { getItem: () => null, setItem: noop },
    requestAnimationFrame: () => 0,
    cancelAnimationFrame: noop,
  });
  vi.stubGlobal("navigator", {});
  const handlers = new Map<string, Handler>();
  const button = {
    addEventListener: (type: string, fn: Handler) => void handlers.set(type, fn),
    removeEventListener: noop,
    setPointerCapture: noop,
    closest: () => null,
    childNodes: [],
    dataset: {} as Record<string, string>,
    style: { transform: "", setProperty: noop },
    getBoundingClientRect: () => ({ left: 300, top: 180, width: 40, height: 80 }),
  };
  const root = { classList: { add: noop, remove: noop } };
  const fire = (type: string, init: Record<string, unknown> = {}) =>
    handlers.get(type)!({ preventDefault: noop, pointerId: 1, button: 0, clientX: 320, clientY: 230, ...init });
  return { button, root, fire, assign };
}

async function mount(options?: { reducedMotion?: boolean }) {
  vi.resetModules();
  const env = fakeBrowser(options);
  const { PeepholeController, usePeephole } = await import("../src/stage/peephole/controller");
  const c = new PeepholeController();
  c.attach(env.root as never, env.button as never);
  const inner = c as unknown as { armedFlag: boolean; phase: string; pending: boolean; tick(dt: number): void; open(): void };
  /** What prepareSheet does once the world is warm and the sheet exists. */
  const arm = () => {
    inner.armedFlag = true;
    c.sim.tune.commitT = 1;
    c.sim.tune.flickT = 0.85;
    // (The real hand-off waits two drawn paper frames; here it opens at once.)
    if (inner.pending) inner.open();
    else c.sim.tune.maxT = Infinity;
  };
  /** Simulated seconds until the page starts to tear (Infinity if it never does). */
  const untilTorn = (limit = 2) => {
    for (let t = 0; t < limit; t += 1 / 60) {
      if (inner.phase === "tearing") return t;
      inner.tick(1 / 60);
    }
    return Infinity;
  };
  return { ...env, c, inner, usePeephole, untilTorn, arm };
}

describe("one press on the o", () => {
  beforeEach(() => vi.useRealTimers());

  it("a touch press tears a warm page on its own, in under a second", async () => {
    const m = await mount();
    m.arm();
    m.fire("pointerdown", { pointerType: "touch" });
    expect(m.inner.phase).toBe("peek");
    // The finger lifts at once (a tap): nothing more is asked of it.
    m.fire("pointerup", { pointerType: "touch" });
    const t = m.untilTorn();
    expect(t).toBeGreaterThan(0.2); // a pluck, not a cut
    expect(t).toBeLessThan(1);
    expect(m.usePeephole.getState().phase).toBe("tearing");
  });

  it("a mouse press, Enter, Space and an assistive click all do the same", async () => {
    for (const press of [
      (m: Awaited<ReturnType<typeof mount>>) => m.fire("pointerdown", { pointerType: "mouse" }),
      (m: Awaited<ReturnType<typeof mount>>) => m.fire("keydown", { key: "Enter" }),
      (m: Awaited<ReturnType<typeof mount>>) => m.fire("keydown", { key: " " }),
      (m: Awaited<ReturnType<typeof mount>>) => m.fire("click", { detail: 0 }),
    ]) {
      const m = await mount();
      m.arm();
      press(m);
      expect(m.untilTorn()).toBeLessThan(1);
    }
  });

  it("the click that follows a press, a key repeat or a second tap changes nothing", async () => {
    const m = await mount();
    m.arm();
    m.fire("pointerdown", { pointerType: "touch" });
    const solo = m.untilTorn();
    const n = await mount();
    n.arm();
    n.fire("pointerdown", { pointerType: "touch" });
    n.fire("pointerup", { pointerType: "touch" });
    n.fire("click", { detail: 1 });
    n.fire("pointerdown", { pointerType: "touch" });
    n.fire("keydown", { key: "Enter", repeat: true });
    expect(n.untilTorn()).toBeCloseTo(solo, 5);
  });

  it("a press before the world is warm pinches the letter and waits; the page opens when it is", async () => {
    const m = await mount();
    m.fire("pointerdown", { pointerType: "touch" });
    m.fire("pointerup", { pointerType: "touch" });
    expect(m.inner.pending).toBe(true);
    expect(m.button.dataset.loading).toBe("true");
    // Held, barely moved, for as long as the load takes: never torn early.
    expect(m.untilTorn(5)).toBe(Infinity);
    expect(m.c.sim.tension).toBeGreaterThan(0.05);
    expect(m.c.sim.tension).toBeLessThan(0.2);
    // The world arrives (prepareSheet): no further input.
    m.arm();
    expect(m.untilTorn()).toBeLessThan(1);
  });

  it("Escape lets go of a waiting rip; a failed engine sends it to /play", async () => {
    const m = await mount();
    m.fire("keydown", { key: "Enter" });
    m.fire("keydown", { key: "Escape" });
    expect(m.inner.pending).toBe(false);
    expect(m.button.dataset.loading).toBeUndefined();
    m.c.engineFailed();
    expect(m.assign).not.toHaveBeenCalled();
    m.fire("pointerdown", { pointerType: "touch" });
    m.c.engineFailed();
    expect(m.assign).toHaveBeenCalledWith("/play");
  });

  it("a drag from the press aims the tear", async () => {
    const m = await mount();
    m.arm();
    m.fire("pointerdown", { pointerType: "touch" });
    m.fire("pointermove", { pointerType: "touch", clientX: 320 - 40, clientY: 230 - 40 });
    expect(m.untilTorn()).toBeLessThan(1);
    expect(m.c.sim.commitDirX).toBeLessThan(-0.5);
    expect(m.c.sim.commitDirY).toBeLessThan(-0.5);
    // Undragged, it runs down and to the right.
    const n = await mount();
    n.arm();
    n.fire("pointerdown", { pointerType: "touch" });
    n.untilTorn();
    expect(n.c.sim.commitDirX).toBeGreaterThan(0.8);
    expect(n.c.sim.commitDirY).toBeGreaterThan(0.2);
  });

  it("with the paper chunk here, a press before the world is warm tears at once, then enters when it is", async () => {
    const m = await mount();
    const calls: { angle: number; done: () => void }[] = [];
    m.c.setFlatTear((_at, angle, done) => (calls.push({ angle, done }), true));
    m.fire("pointerdown", { pointerType: "touch" });
    // Torn on the press itself: no waiting, no pinch, no loading shade.
    expect(calls).toHaveLength(1);
    expect(m.button.dataset.loading).toBeUndefined();
    expect(m.usePeephole.getState().phase).toBe("tearing");
    expect(m.c.sim.held).toBe(false);
    // A second press, a click, or the tick's own opener change nothing.
    m.fire("pointerdown", { pointerType: "touch" });
    m.fire("click", { detail: 1 });
    expect(m.untilTorn(1)).toBe(Infinity);
    expect(calls).toHaveLength(1);
    // The halves are gone before the world is warm: it waits, then goes in.
    calls[0].done();
    expect(m.inner.phase).toBe("rest");
    m.inner.armedFlag = true;
    (m.c as unknown as { enterTorn(): void }).enterTorn();
    expect(m.inner.phase).toBe("game");
  });

  it("a press that beat the paper chunk is torn as soon as the chunk arrives", async () => {
    const m = await mount();
    m.fire("pointerdown", { pointerType: "touch" });
    expect(m.inner.pending).toBe(true);
    let torn = 0;
    m.c.setFlatTear(() => (torn++, true));
    expect(torn).toBe(1);
    expect(m.button.dataset.loading).toBeUndefined();
  });

  it("reduced motion: a click waits for the world without moving the letter", async () => {
    const m = await mount({ reducedMotion: true });
    m.fire("pointerdown", { pointerType: "touch" });
    expect(m.inner.pending).toBe(false); // the click does it, not the press
    m.fire("click", { detail: 1 });
    expect(m.inner.pending).toBe(true);
    expect(m.button.dataset.loading).toBe("true");
    m.inner.tick(1 / 60);
    expect(m.c.sim.tension).toBe(0);
  });
});
