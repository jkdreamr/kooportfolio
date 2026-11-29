import { describe, expect, it } from "vitest";
import { launchState, stepAir, G, type AirState } from "../../src/game/core/golf/flight";
import { simulate } from "../../src/game/core/golf/simulate";
import { DEG, fairway, fly, launch } from "./helpers";

describe("golf flight (PLAN_GOLF §4.4)", () => {
  it("is deterministic", () => {
    const a = fly(launch("7i"), fairway(), 3, -2),
      b = fly(launch("7i"), fairway(), 3, -2);
    expect(Array.from(a.path)).toEqual(Array.from(b.path));
    expect(a.rest).toEqual(b.rest);
  });
  it("halving the step changes carry by < 0.5 m", () => {
    for (const c of ["D", "7i", "SW"] as const) {
      const l = launch(c);
      const a = simulate(fairway(), 0, 0, l, 0, 0).carry,
        b = simulate(fairway(), 0, 0, l, 0, 0, { dt: 1 / 480 }).carry;
      expect(Math.abs(a - b), c).toBeLessThan(0.5);
    }
  });
  it("a 10 m/s headwind shortens a driver 8–14%; a tailwind helps less", () => {
    const still = fly(launch("D")).carry;
    const head = fly(launch("D"), fairway(), 0, 10).carry;
    const tail = fly(launch("D"), fairway(), 0, -10).carry;
    const loss = 1 - head / still;
    expect(loss).toBeGreaterThanOrEqual(0.08);
    expect(loss).toBeLessThanOrEqual(0.14);
    expect(tail).toBeGreaterThan(still);
    expect(tail - still).toBeLessThan(still - head);
  });
  it("a crosswind moves the landing point downwind", () => {
    expect(fly(launch("7i"), fairway(), 6, 0).land.x).toBeGreaterThan(3);
    expect(fly(launch("7i"), fairway(), -6, 0).land.x).toBeLessThan(-3);
  });
  it("a draw lands left of a fade, and a shaped shot finishes near the aim line", () => {
    const draw = fly(launch("6i", "full", { shape: -2 })),
      fade = fly(launch("6i", "full", { shape: 2 }));
    expect(draw.land.x).toBeLessThan(fade.land.x);
    expect(Math.abs(draw.land.x)).toBeLessThan(8);
    expect(Math.abs(fade.land.x)).toBeLessThan(8);
    expect(fade.carry).toBeLessThan(draw.carry);
  });
  it("a punch flies lower and the wind moves it about half as much", () => {
    const full = launch("7i"),
      punch = launch("7i", "punch");
    expect(fly(punch).apex).toBeLessThan(fly(full).apex);
    // Sideways drift in a crosswind, and carry lost into a headwind.
    const ratio = fly(punch, fairway(), 6, 0).land.x / fly(full, fairway(), 6, 0).land.x;
    expect(ratio).toBeGreaterThan(0.3);
    expect(ratio).toBeLessThan(0.75);
    const lost = (l: typeof full) => fly(l).carry - fly(l, fairway(), 0, 8).carry;
    expect(lost(punch)).toBeLessThan(lost(full) * 0.75);
  });
  it("energy never increases in still air", () => {
    const s: AirState = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, w: 0, ax: 1, ay: 0, az: 0 };
    for (const [v, a, spin] of [
      [60, 11.5, 2700],
      [46, 20, 6800],
      [27, 37, 10200],
    ]) {
      launchState(s, 0, 0, 0, v, a * DEG, 0, spin, 0.05);
      let e = (s.vx ** 2 + s.vy ** 2 + s.vz ** 2) / 2 + G * s.y;
      for (let i = 0; i < 2000 && s.y >= 0; i++) {
        stepAir(s, 1 / 240, 0, 0);
        const e2 = (s.vx ** 2 + s.vy ** 2 + s.vz ** 2) / 2 + G * s.y;
        expect(e2).toBeLessThanOrEqual(e + 1e-6);
        e = e2;
      }
    }
  });
});
