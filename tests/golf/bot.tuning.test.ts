import { describe, expect, it } from "vitest";
import { writeFileSync } from "node:fs";
import { printTable, tabulate } from "./tuningSim";
import type { Policy } from "../../src/game/core/golf/bot";

/**
 * The tuning bands (PLAN_GOLF §8.2). Rounds per course and policy come from
 * GOLF_TUNING_ROUNDS (the evidence printout uses 300; the default keeps the
 * suite quick). GOLF_TUNING_OUT writes the printed tables to a file.
 */
const N = Number(process.env.GOLF_TUNING_ROUNDS ?? 150);
const run = (course: "stanford" | "korea", policy: Policy) => tabulate(course, policy, N);
const T = {
  stanford: { sensible: run("stanford", "sensible"), steady: run("stanford", "steady"), beginner: run("stanford", "beginner") },
  korea: { sensible: run("korea", "sensible"), steady: run("korea", "steady"), beginner: run("korea", "beginner") },
};
const text = Object.values(T)
  .flatMap((c) => Object.values(c).map(printTable))
  .join("\n\n");
if (process.env.GOLF_TUNING_OUT) writeFileSync(process.env.GOLF_TUNING_OUT, text + "\n");
else console.log(text);
const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

describe(`golf tuning bands (${N} rounds per course and policy)`, () => {
  for (const course of ["stanford", "korea"] as const) {
    const t = T[course];
    it(`${course}: sensible plays near par`, () => {
      expect(Math.abs(t.sensible.total - t.sensible.par)).toBeLessThanOrEqual(1.5);
      for (const h of t.sensible.holes) expect(Math.abs(h.avg - h.par), h.name).toBeLessThanOrEqual(0.6);
      const gir = mean(t.sensible.holes.map((h) => h.gir));
      expect(gir).toBeGreaterThanOrEqual(0.5);
      expect(gir).toBeLessThanOrEqual(0.8);
      const putts = mean(t.sensible.holes.map((h) => h.putts));
      expect(putts).toBeGreaterThanOrEqual(1.5);
      expect(putts).toBeLessThanOrEqual(2);
      expect(mean(t.sensible.holes.map((h) => h.threePutts))).toBeLessThan(0.12);
    });
    it(`${course}: steady is 3 to 7 over, beginner 5 to 10 over`, () => {
      const steady = t.steady.total - t.steady.par,
        beginner = t.beginner.total - t.beginner.par;
      expect(steady).toBeGreaterThanOrEqual(3);
      expect(steady).toBeLessThanOrEqual(7);
      expect(beginner).toBeGreaterThanOrEqual(5);
      expect(beginner).toBeLessThanOrEqual(10);
      expect(mean(t.beginner.holes.map((h) => h.maxed))).toBeLessThan(0.08);
      const pens = t.beginner.holes.reduce((s, h) => s + h.penalties, 0);
      expect(pens).toBeGreaterThanOrEqual(0.5);
      expect(pens).toBeLessThanOrEqual(3);
      t.beginner.holes.forEach((h, i) => expect(h.avg, h.name).toBeGreaterThan(t.sensible.holes[i].avg));
      const pars3 = t.sensible.holes.filter((h) => h.par === 3);
      expect(mean(pars3.map((h) => h.aces))).toBeLessThanOrEqual(0.01);
    });
  }
  it("Pine Terraces is harder for a beginner and about as hard for a good player", () => {
    const b = T.korea.beginner.total - T.stanford.beginner.total;
    // 0.4 (was 0.5): balls off the Korean ridges used to fall through the
    // rising ground past the bounds and finish OB; now they land and roll.
    expect(b).toBeGreaterThanOrEqual(0.4);
    expect(b).toBeLessThanOrEqual(3);
    expect(Math.abs(T.korea.sensible.total - T.stanford.sensible.total)).toBeLessThanOrEqual(1);
  });
});
