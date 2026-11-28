// Tapping the "o": the press dents the paper, each tap leaves a deeper mark,
// the third opens a hairline crack, and none of it ever tears the page.
import { describe, expect, it } from "vitest";
import { CRACK_TAP, MAX_TAPS, PeepholeSim, handDistanceForTension } from "../src/stage/peephole/spring";
import { buildSeam, tapMark, widerFronts } from "../src/stage/peephole/tear";

const L = 220;
function run(sim: PeepholeSim, seconds: number, each?: () => void) {
  const frames = Math.round(seconds * 60);
  for (let i = 0; i < frames; i++) {
    sim.advance(1 / 60);
    each?.();
  }
}
/** One tap as the controller drives it: grab, press, ~90 ms, release, tap. */
function tap(sim: PeepholeSim) {
  sim.grab(0, 0);
  sim.press();
  run(sim, 0.09);
  sim.release();
  return sim.tap();
}
const seam = () =>
  buildSeam({ origin: { x: 820, y: 290 }, dir: { x: 3, y: 1 }, width: 1440, height: 900, rim: 18, seed: 7 });

describe("press and tap", () => {
  it("a press dents the sheet within 100 ms and holds there", () => {
    const sim = new PeepholeSim(L);
    sim.press();
    run(sim, 0.1);
    expect(sim.dent).toBeGreaterThan(0.9);
    expect(sim.atRest).toBe(false);
    run(sim, 1);
    expect(sim.dent).toBeCloseTo(1, 2);
  });

  it("a press that becomes a pull lifts and leaves no mark", () => {
    const sim = new PeepholeSim(L);
    sim.press();
    run(sim, 0.2);
    sim.lift();
    run(sim, 1);
    expect(sim.dent).toBeCloseTo(0, 2);
    expect(sim.taps).toBe(0);
    expect(sim.atRest).toBe(true);
  });

  it("a tap pops back past flat once and settles within 400 ms on a deeper dimple", () => {
    const sim = new PeepholeSim(L);
    expect(tap(sim)).toBe(1);
    let low = Infinity;
    let lastMoving = 0;
    const t0 = sim.time;
    run(sim, 1, () => {
      low = Math.min(low, sim.dent);
      if (Math.abs(sim.dent - sim.dentRest) > 0.01) lastMoving = sim.time - t0;
    });
    expect(low).toBeLessThan(sim.dentRest - 0.05); // a visible overshoot
    expect(lastMoving).toBeLessThan(0.4);
    expect(sim.dent).toBeCloseTo(sim.dentRest, 2);
    run(sim, 2);
    expect(sim.atRest).toBe(true);
    const first = sim.dentRest;
    tap(sim);
    expect(sim.dentRest).toBeGreaterThan(first);
  });

  it("the letter twists after a tap, alternating, and comes back", () => {
    const sim = new PeepholeSim(L);
    tap(sim);
    let a = 0;
    run(sim, 0.3, () => (a = Math.abs(sim.angle) > Math.abs(a) ? sim.angle : a));
    run(sim, 2);
    tap(sim);
    let b = 0;
    run(sim, 0.3, () => (b = Math.abs(sim.angle) > Math.abs(b) ? sim.angle : b));
    expect(Math.abs(a)).toBeGreaterThan(0.01);
    expect(Math.abs(a)).toBeLessThan(0.12);
    expect(Math.sign(a)).toBe(-Math.sign(b));
    run(sim, 3);
    expect(sim.atRest).toBe(true);
  });

  it("taps alone never commit, never crack the pull preview, and are capped", () => {
    const sim = new PeepholeSim(L);
    let committed = false;
    sim.on((e) => (committed ||= e === "commit"));
    for (let i = 0; i < 12; i++) {
      tap(sim);
      run(sim, 0.5);
    }
    expect(sim.taps).toBe(MAX_TAPS);
    expect(committed).toBe(false);
    expect(sim.committed).toBe(false);
    expect(sim.crack).toBeLessThan(0.001);
    expect(sim.tension).toBeLessThan(0.01);
  });

  it("a tapped seam tears at a lower pull, by at most 15%", () => {
    const pull = (taps: number, T: number) => {
      const sim = new PeepholeSim(L);
      for (let i = 0; i < taps; i++) {
        tap(sim);
        run(sim, 0.5);
      }
      sim.grab(0, 0);
      sim.drag(handDistanceForTension(T, L), 0);
      run(sim, 3);
      return sim.committed;
    };
    expect(pull(0, 0.95)).toBe(false);
    expect(pull(MAX_TAPS, 0.95)).toBe(true);
    expect(pull(MAX_TAPS, 0.83)).toBe(false);
    expect(new PeepholeSim(L).commitT).toBe(1);
    // Before the world is ready the threshold stays out of reach.
    const loading = new PeepholeSim(L, { commitT: Infinity, flickT: Infinity });
    for (let i = 0; i < MAX_TAPS; i++) tap(loading);
    expect(loading.commitT).toBe(Infinity);
  });
});

describe("the mark taps leave", () => {
  it("is nothing before the first tap", () => {
    expect(tapMark(seam(), 0)).toBeNull();
  });

  it("creases at once, longer and deeper with each tap; no crack before the third", () => {
    const s = seam();
    const one = tapMark(s, 1)!;
    const two = tapMark(s, 2)!;
    expect(one.crack).toBeNull();
    expect(two.crack).toBeNull();
    expect(one.open).toBe(0);
    expect(one.depth).toBeGreaterThan(0.5);
    expect(two.depth).toBeGreaterThan(one.depth);
    // Through the letter and out past its rim on both sides.
    expect(one.crease.back).toBeLessThan(-s.rim - 10);
    expect(one.crease.front).toBeGreaterThan(s.rim + 10);
    expect(two.crease.back).toBeLessThan(one.crease.back);
    expect(two.crease.front).toBeGreaterThan(one.crease.front);
  });

  it("opens a hairline across the letter on the third tap, inside the crease", () => {
    const s = seam();
    const three = tapMark(s, CRACK_TAP)!;
    expect(three.crack).not.toBeNull();
    expect(three.crack!.back).toBeLessThan(-s.rim);
    expect(three.crack!.front).toBeGreaterThan(s.rim);
    expect(three.crack!.back).toBeGreaterThan(three.crease.back);
    expect(three.crack!.front).toBeLessThan(three.crease.front);
    // A hairline: 2–4 px across at its widest.
    expect(three.open * 2).toBeGreaterThanOrEqual(2);
    expect(three.open * 2).toBeLessThanOrEqual(4);
    const five = tapMark(s, 5)!;
    expect(five.crack!.front - five.crack!.back).toBeGreaterThan(three.crack!.front - three.crack!.back);
    expect(five.open * 2).toBeLessThanOrEqual(4);
    // Capped: more taps change nothing, and it never nears the page edge.
    expect(tapMark(s, 40)).toEqual(five);
    expect(five.crease.front - five.crease.back).toBeLessThan(200);
  });

  it("merges with the pull's own fronts, whichever is wider", () => {
    const a = { back: -20, front: 30 };
    expect(widerFronts(a, null)).toBe(a);
    expect(widerFronts(a, { back: -40, front: 10 })).toEqual({ back: -40, front: 30 });
  });
});
