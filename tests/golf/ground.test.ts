import { describe, expect, it } from "vitest";
import { simulate, type Field } from "../../src/game/core/golf/simulate";
import { flatField, holeBounds, holeField } from "../../src/game/core/golf/terrain";
import { stimpDecel } from "../../src/game/core/golf/ground";
import { COURSES } from "../../src/game/core/golf/courses";
import { mulberry32 } from "../../src/game/core/golf/wind";
import { FOOTHILLS, TERRACES, fly, launch } from "./helpers";

const roll = (field: Field, speed: number, dir = 0) => simulate(field, 0, 0, { speed, angle: 0, dir, spin: 0, tilt: 0, roll: true });

describe("golf ground (PLAN_GOLF §4.4)", () => {
  it("a putt released at 1.83 m/s rolls the stimp distance (±3%)", () => {
    for (const t of [FOOTHILLS, TERRACES]) {
      const d = roll(flatField(t, "green"), 1.83).total;
      const stimp = t.greenStimp * 0.3048;
      expect(Math.abs(d / stimp - 1), `${t.units}`).toBeLessThan(0.03);
    }
    expect(stimpDecel(10.5)).toBeCloseTo(0.52, 2);
    expect(stimpDecel(9)).toBeCloseTo(0.61, 2);
  });
  it("uphill putts stop shorter than downhill ones", () => {
    const up = roll(flatField(FOOTHILLS, "green", [0, 0.02]), 2.5).total; // rises toward +z… play is −z: downhill
    const down = roll(flatField(FOOTHILLS, "green", [0, -0.02]), 2.5).total; // height grows toward −z: uphill
    expect(down).toBeLessThan(up);
  });
  it("a ball at rest on a 2% green slope stays", () => {
    const r = roll(flatField(FOOTHILLS, "green", [0.02, 0]), 0);
    expect(r.total).toBeLessThan(0.01);
  });
  it("a full wedge on a soft green stops within 3 m of its pitch mark and can come back", () => {
    let back = false;
    for (const c of ["PW", "GW", "SW", "LW"] as const) {
      const r = fly(launch(c, "full", { tuning: TERRACES }), flatField(TERRACES, "green"));
      const run = -r.rest.z - -r.land.z;
      expect(Math.abs(run), c).toBeLessThan(3);
      if (run < -0.3) back = true;
    }
    expect(back).toBe(true);
  });
  it("a driver rolls 15–30 m on firm Foothills fairway and 5–15 m on Pine Terraces zoysia", () => {
    const s = fly(launch("D"), flatField(FOOTHILLS));
    const k = fly(launch("D", "full", { tuning: TERRACES }), flatField(TERRACES));
    expect(s.total - s.carry).toBeGreaterThanOrEqual(15);
    expect(s.total - s.carry).toBeLessThanOrEqual(30);
    expect(k.total - k.carry).toBeGreaterThanOrEqual(5);
    expect(k.total - k.carry).toBeLessThanOrEqual(15);
  });
  it("a bunker stops the ball within 2 m", () => {
    const r = fly(launch("7i"), flatField(FOOTHILLS, "bunker"));
    expect(r.total - r.carry).toBeLessThan(2);
  });
  it("the cart path kicks further than fairway", () => {
    const path = fly(launch("7i"), flatField(FOOTHILLS, "path"));
    const fw = fly(launch("7i"), flatField(FOOTHILLS, "fairway"));
    expect(path.total - path.carry).toBeGreaterThan(fw.total - fw.carry);
  });
  it("a stone wall sends a rolling ball back toward the fairway", () => {
    const field: Field = { ...flatField(TERRACES, "fairway"), walls: [{ pts: [[-10, -8], [10, -8]], h: 1.2 }] };
    const r = roll(field, 6);
    expect(r.events.some((e) => e.kind === "wall")).toBe(true);
    expect(r.rest.z).toBeGreaterThan(-8);
  });
  it("roll always ends within 25 s, from 1000 seeded starts on every hole", () => {
    for (const course of Object.values(COURSES))
      for (const hole of course.holes) {
        const rng = mulberry32(hole.base.seed * 13 + 5);
        const b = holeBounds(hole, -10);
        const field = holeField(course, hole, hole.pins[1]);
        for (let i = 0; i < 1000; i++) {
          const x = b.minX + rng() * (b.maxX - b.minX),
            z = b.minZ + rng() * (b.maxZ - b.minZ);
          const r = simulate(field, x, z, { speed: rng() * 6, angle: 0, dir: rng() * 6.28, spin: 0, tilt: 0, roll: true });
          expect(r.duration).toBeLessThanOrEqual(25.5);
          expect(Number.isFinite(r.rest.x + r.rest.z)).toBe(true);
        }
      }
  });
});
