import { describe, expect, it } from "vitest";
import { LAYERS, RIDGE_OAKS, ridgeY } from "../../src/game/scenes/golf/GolfBackdrop";
import { HERO_CAP, TUFT_CAP, heroesOf } from "../../src/game/scenes/golf/GolfHole";
import { framingTrees } from "../../src/game/scenes/golf/compose";
import { COURSES } from "../../src/game/core/golf/courses";
import { treesOf } from "../../src/game/core/golf/terrain";

describe("golf scenery", () => {
  it("every ridge ring closes (whole-number frequencies only)", () => {
    for (const layers of Object.values(LAYERS))
      for (const L of layers)
        for (const u of [0, 0.1, 0.3, 0.5, 0.7, 0.9, 1]) expect(Math.abs(ridgeY(L, 0, u, 0) - ridgeY(L, Math.PI * 2, u, 0))).toBeLessThan(1e-6);
  });
  it("instance caps per tier", () => {
    expect(RIDGE_OAKS.high[0] + RIDGE_OAKS.high[1]).toBeLessThanOrEqual(260);
    expect(RIDGE_OAKS.medium[0]).toBeLessThanOrEqual(RIDGE_OAKS.high[0] * 0.6);
    expect(RIDGE_OAKS.low[0]).toBeLessThanOrEqual(RIDGE_OAKS.high[0] * 0.3);
    expect(TUFT_CAP.low).toBe(0);
    expect(TUFT_CAP.medium).toBeLessThan(TUFT_CAP.high);
    for (const c of Object.values(COURSES))
      for (const h of c.holes) {
        const shown = [...treesOf(h), ...framingTrees(h, treesOf(h))];
        expect(heroesOf(h, shown, "high").size).toBeLessThanOrEqual(HERO_CAP);
        expect(heroesOf(h, shown, "low").size).toBe(0);
      }
  });
});
