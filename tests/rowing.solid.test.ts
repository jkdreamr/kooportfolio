import { describe, expect, it } from "vitest";
import { BRIDGE, BUOY, HULL_HALF, PEDAL, V_MAX, bridgeGap, freshRowInput, hullGap, newRace, stepRace, type Race, type RaceOptions } from "../src/game/core/rowing";
import { HALF_WIDTH } from "../src/game/core/rowCourse";

/** Every solid circle at the race's current time: [s, d, radius]. */
const solids = (r: Race): [number, number, number][] => [
  ...r.course.bends.map((b): [number, number, number] => [b.apexS, b.apexD, BUOY.radius]),
  ...r.pedals.map((p): [number, number, number] => [p.s, p.d, PEDAL.radius]),
];
const deepest = (r: Race) =>
  Math.max(bridgeGap(r, r.boats[0], 1), bridgeGap(r, r.boats[0], -1), ...solids(r).map(([s, d, R]) => hullGap(r, r.boats[0], s, d, R)));

/** A Grand Prix with the rivals parked far away, the player placed by hand. */
function place(s: number, d: number, th: number, v: number, o: RaceOptions = {}) {
  const r = newRace({ mode: "gp", seed: 3, ...o });
  r.t = 1;
  r.boats.forEach((b, i) => i && ((b.s = -400 - i * 20), (b.finished = true)));
  const p = r.boats[0];
  Object.assign(p, { s, d, th, v });
  return { r, p };
}
const run = (r: Race, seconds: number, steer: (t: number) => number, each?: () => void) => {
  const inputs = [freshRowInput(), freshRowInput(), freshRowInput(), freshRowInput()];
  for (let i = 0; i < seconds * 60; i++) {
    inputs[0].steer = steer(i / 60);
    stepRace(r, inputs);
    each?.();
  }
};

describe("Regatta: obstacles are solid", () => {
  it("no approach to a pier, buoy or pedal boat ever passes through it", () => {
    const c = newRace({ mode: "gp" }).course;
    let worst = 0;
    const targets: [number, number][] = [
      [c.bridge, BRIDGE.gap + 1],
      [c.bridge, -BRIDGE.gap - 1],
      ...c.bends.map((b): [number, number] => [b.apexS, b.apexD]),
      ...newRace({ mode: "gp" }).pedals.map((p): [number, number] => [p.s, 0]),
    ];
    for (const [s, d] of targets)
      for (const off of [-0.8, -0.3, 0, 0.3, 0.8])
        for (const th of [-0.25, 0, 0.25])
          for (const v of [6, 12, V_MAX]) {
            const { r, p } = place(s - 10, d + off - Math.sin(th) * 10, th, v);
            p.boostT = v > 13 ? 5 : 0;
            run(r, 2, () => 0, () => void (worst = Math.max(worst, deepest(r))));
          }
    // Resolved every step: at most a hair of overlap after the step.
    expect(worst).toBeLessThan(0.12);
  }, 120_000);
  it("the bridge: no boat passes through an abutment, only under the arch", () => {
    // Every lane across the water, straight and angled, slow and flat out,
    // on both courses (and the mirrored river): any boat that gets past the
    // bridge crossed it inside the arch, and the hull never sinks in.
    for (const o of [{}, { course: "river" }, { course: "river", mirror: true }] as RaceOptions[]) {
      const bridge = newRace(o).course.bridge;
      let worst = 0;
      for (let d = -HALF_WIDTH + 0.3; d <= HALF_WIDTH - 0.3; d += 0.35)
        for (const th of [-0.2, 0, 0.2])
          for (const v of [8, V_MAX]) {
            const { r, p } = place(bridge - 9, d - Math.sin(th) * 9, th, v, o);
            p.boostT = v > 13 ? 5 : 0;
            let crossD = NaN,
              prev = p.s;
            run(r, 3, () => 0, () => {
              worst = Math.max(worst, bridgeGap(r, p, 1), bridgeGap(r, p, -1));
              if (prev < bridge && p.s >= bridge) crossD = p.d;
              prev = p.s;
            });
            if (p.s > bridge + BRIDGE.half + 3.5) expect(Math.abs(crossD)).toBeLessThanOrEqual(BRIDGE.gap - HULL_HALF + 0.12);
            // A boat lined up on the arch is never stopped by it.
            if (th === 0 && Math.abs(d) < BRIDGE.gap - 0.8) expect(p.s).toBeGreaterThan(bridge + BRIDGE.half + 3.5);
          }
      expect(worst).toBeLessThan(0.12);
    }
  }, 120_000);
  it("a head-on abutment hit stops the boat dead and bounces it back", () => {
    const { r, p } = place(newRace().course.bridge - 6, BRIDGE.gap + 1.5, 0, 12);
    let minV = 99,
      back = false,
      prev = p.s;
    const events: string[] = [];
    run(r, 1, () => 0, () => {
      minV = Math.min(minV, p.v);
      if (p.s < prev - 1e-4) back = true;
      prev = p.s;
      for (const e of r.events) if (e.boat === 0) events.push(e.k);
    });
    expect(minV).toBeLessThan(1);
    expect(back).toBe(true);
    expect(events).toContain("pier");
  });
  it("is fair: from anywhere against the abutments, steering for the arch gets you through", () => {
    const bridge = newRace().course.bridge;
    for (const side of [1, -1])
      for (const d of [BRIDGE.gap + 0.6, BRIDGE.gap + 2, 6.5, HALF_WIDTH - 0.2]) {
        const { r, p } = place(bridge - 6, side * d, 0, 12);
        // Into the face, then steer for the middle: aim at d = 0 a few lengths
        // on (full lock held for ever just spins the boat round).
        run(r, 9, (t) => (t > 1 ? Math.max(-1, Math.min(1, (Math.atan2(-p.d, 8) - p.th) * 2.5)) : 0));
        expect(p.s).toBeGreaterThan(bridge + 6);
      }
  });
  it("lying along the bank never pins a boat there", () => {
    const { r, p } = place(30, HALF_WIDTH, 0, 8);
    run(r, 1.5, () => -1);
    expect(p.d).toBeLessThan(HALF_WIDTH - 1);
  });
  it("the wrong-way reset still works next to an obstacle", () => {
    const { r, p } = place(newRace().course.bridge - 6, BRIDGE.gap + 1, Math.PI * 0.9, 3);
    const seen: string[] = [];
    run(r, 3.5, () => 0, () => r.events.forEach((e) => e.boat === 0 && seen.push(e.k)));
    expect(seen).toContain("reset");
    expect(Math.abs(p.th)).toBeLessThan(Math.PI / 2);
  });
});
