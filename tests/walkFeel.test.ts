import { describe, expect, it } from "vitest";
import { canStand, findPath, smoothPath, walkable, walkHeightAt } from "../src/game/core/world";
import { stepVelocity, turnToward } from "../src/game/core/walkMotion";
import { createGait, runCadence, runHalfAngle, stanceShare, stepGait, RUN_FROM } from "../src/game/world/character/locomotion";
import { wheelKind } from "../src/game/world/walkRig";

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

describe("the drawn facing", () => {
  it("turns the short way across ±π, never more than 16 rad/s", () => {
    let yaw = 3;
    const start = yaw;
    let total = 0;
    for (let i = 0; i < 120; i++) {
      const next = turnToward(yaw, -3, 1 / 60);
      expect(Math.abs(next - yaw)).toBeLessThanOrEqual(16 / 60 + 1e-12);
      total += next - yaw;
      yaw = next;
    }
    // 0.283 rad the short way (up through π), not 6 rad back through 0.
    expect(total).toBeCloseTo(2 * Math.PI - 6, 3);
    expect(Math.abs(wrap(yaw + 3))).toBeLessThan(1e-3);
    expect(yaw).toBeGreaterThan(start);
    // 1,000 random pairs: never more than π in total.
    let seed = 7;
    const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 * Math.PI - Math.PI;
    for (let k = 0; k < 1000; k++) {
      let y = rand(),
        sum = 0;
      const h = rand();
      for (let i = 0; i < 90; i++) {
        const n = turnToward(y, h, 1 / 60);
        sum += Math.abs(n - y);
        y = n;
      }
      expect(sum).toBeLessThanOrEqual(Math.PI + 1e-9);
    }
  });
});

describe("walking speed", () => {
  const ramp = (fps: number, from: number, to: number) => {
    const v = { vx: 0, vz: from };
    let t = 0,
      d = 0;
    while (Math.abs(v.vz - to) > 1e-9 && t < 2) {
      stepVelocity(v, 0, to, 1 / fps);
      d += v.vz / fps;
      t += 1 / fps;
    }
    return { t, d };
  };
  it("starts in 0.09–0.16 s and stops short, at any frame rate", () => {
    for (const fps of [30, 60, 144]) {
      expect(ramp(fps, 0, 4.6).t).toBeGreaterThanOrEqual(0.09);
      expect(ramp(fps, 0, 4.6).t).toBeLessThanOrEqual(0.16 + 1 / fps);
      expect(ramp(fps, 4.6, 0).d).toBeLessThanOrEqual(0.25);
      expect(ramp(fps, 8.5, 0).d).toBeLessThanOrEqual(0.8);
    }
  });
});

describe("click paths", () => {
  const lineWalks = (a: [number, number], b: [number, number], world: "home" | "stanford" | "korea") => walkable(a[0], a[1], b[0], b[1], world);
  const turns = (start: [number, number], path: [number, number][]) => {
    let n = 0,
      prev = NaN,
      from = start;
    for (const p of path) {
      const a = Math.atan2(p[0] - from[0], p[1] - from[1]);
      if (Number.isFinite(prev) && Math.abs(wrap(a - prev)) > (30 * Math.PI) / 180) n++;
      prev = a;
      from = p;
    }
    return n;
  };
  const length = (start: [number, number], path: [number, number][]) => {
    let d = 0,
      from = start;
    for (const p of path) {
      d += Math.hypot(p[0] - from[0], p[1] - from[1]);
      from = p;
    }
    return d;
  };
  for (const world of ["home", "stanford", "korea"] as const)
    it(`${world}: straight where it can be, walkable everywhere, never longer`, () => {
      let seed = world.length * 101;
      const rand = (a: number, b: number) => a + ((seed = (seed * 16807) % 2147483647) / 2147483647) * (b - a);
      let checked = 0,
        clear = 0;
      for (let k = 0; k < 400 && checked < 40; k++) {
        const s: [number, number] = [rand(-30, 30), rand(-30, 40)],
          e: [number, number] = [s[0] + rand(-12, 12), s[1] + rand(-12, 12)];
        if (!canStand(s[0], s[1], world) || !canStand(e[0], e[1], world)) continue;
        const path = smoothPath(s, findPath(s, e, world), world);
        if (!path.length) continue;
        checked++;
        // Every segment walks: standable at 0.05 and no riser over the step.
        let from = s;
        for (const p of path) {
          const n = Math.max(1, Math.ceil(Math.hypot(p[0] - from[0], p[1] - from[1]) / 0.05));
          let hy = walkHeightAt(from[0], from[1], world);
          for (let i = 1; i <= n; i++) {
            const x = from[0] + ((p[0] - from[0]) * i) / n,
              z = from[1] + ((p[1] - from[1]) * i) / n;
            expect(canStand(x, z, world), `${world} ${s} → ${e} at ${x.toFixed(2)},${z.toFixed(2)}`).toBe(true);
            const y = walkHeightAt(x, z, world);
            expect(Math.abs(y - hy)).toBeLessThan(0.6);
            hy = y;
          }
          from = p;
        }
        const end = path.at(-1)!,
          straight = Math.hypot(end[0] - s[0], end[1] - s[1]);
        // Where the straight line walks, the path is (nearly) it: no zigzag.
        if (lineWalks(s, end, world) && straight < 13) {
          clear++;
          expect(length(s, path), `${world} ${s} → ${e}`).toBeLessThanOrEqual(straight * 1.08 + 1e-9);
          expect(turns(s, path)).toBe(0);
        }
        // Smoothing a smoothed path changes nothing.
        expect(smoothPath(s, path, world).length).toBeLessThanOrEqual(path.length);
      }
      expect(checked).toBeGreaterThan(10);
      expect(clear).toBeGreaterThan(3);
    });
});

describe("the run", () => {
  const LEG = 0.7;
  /** Foot slide: planted-foot travel against the body's over a stance. */
  const slide = (s: number) => {
    const cadence = runCadence(s),
      a = runHalfAngle(s, cadence),
      stance = stanceShare(s) / cadence;
    return Math.abs(2 * LEG * Math.sin(a) - s * stance) / (s * stance);
  };
  it("plants the feet: slide ≤ 3% at the player's walk, ≤ 8% sprinting; cadence ≤ 2.8 Hz", () => {
    expect(slide(4.6 / 0.65)).toBeLessThanOrEqual(0.03);
    expect(slide(8.5 / 0.65)).toBeLessThanOrEqual(0.08);
    expect(runCadence(4.6 / 0.65)).toBeLessThanOrEqual(2.8);
    expect(runCadence(RUN_FROM)).toBeCloseTo(1.15 + 0.32 * 4, 9);
  });
  it("leaves the walk below 4 u/s untouched (villagers)", () => {
    const a = createGait(3),
      b = createGait(3);
    for (let i = 0; i < 200; i++) {
      const pa = stepGait(a, 1 / 60, 0, 3.4, 0);
      const pb = stepGait(b, 1 / 60, 0, 3.4, 0);
      expect(pa.hipL).toBe(pb.hipL);
    }
    // The pose at 3.4 never reaches the run: its smoothed speed stays under.
    expect(a.speed).toBeLessThan(RUN_FROM);
  });
});

describe("wheel classifier", () => {
  it("tells a trackpad from a mouse per burst", () => {
    expect(wheelKind({ deltaMode: 0, deltaX: 0.5, deltaY: 3.25 })).toBe("pad");
    expect(wheelKind({ deltaMode: 0, deltaX: 12, deltaY: 0 })).toBe("pad");
    expect(wheelKind({ deltaMode: 0, deltaX: 0, deltaY: 2 })).toBe("pad"); // momentum tail
    expect(wheelKind({ deltaMode: 0, deltaX: 0, deltaY: 100 })).toBe("mouse");
    expect(wheelKind({ deltaMode: 0, deltaX: 0, deltaY: 4, wheelDeltaY: -120 })).toBe("mouse");
    expect(wheelKind({ deltaMode: 1, deltaX: 0, deltaY: 3 })).toBe("mouse"); // Firefox lines
  });
});
