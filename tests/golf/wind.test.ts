import { describe, expect, it } from "vitest";
import { windFor } from "../../src/game/core/golf/wind";
import { FOOTHILLS, TERRACES } from "../../src/game/core/golf/courses/tuning";

describe("golf wind (PLAN_GOLF §4.5)", () => {
  it("is seeded and stable", () => {
    expect(windFor(FOOTHILLS, 42, 3, 1)).toEqual(windFor(FOOTHILLS, 42, 3, 1));
    expect(windFor(FOOTHILLS, 42, 3, 1)).not.toEqual(windFor(FOOTHILLS, 43, 3, 1));
  });
  it("stays within each course's range", () => {
    for (const t of [FOOTHILLS, TERRACES])
      for (let s = 1; s < 300; s++)
        for (let h = 0; h < 6; h++) {
          const w = windFor(t, s, h, s % 4);
          expect(w.speed).toBeGreaterThanOrEqual(t === FOOTHILLS ? t.windRange[0] * 0.75 : 0);
          expect(w.speed).toBeLessThanOrEqual(t.windRange[1]);
          expect(Math.hypot(w.x, w.z)).toBeCloseTo(w.speed, 9);
        }
  });
  it("Pine Terraces swirls: its direction varies more from hole to hole", () => {
    const spread = (t: typeof FOOTHILLS) => {
      let sum = 0;
      for (let s = 1; s <= 500; s++) {
        const a = windFor(t, s, 0, 0).toward,
          b = windFor(t, s, 1, 0).toward;
        sum += Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
      }
      return sum / 500;
    };
    expect(spread(TERRACES)).toBeGreaterThan(spread(FOOTHILLS) * 1.8);
  });
});
