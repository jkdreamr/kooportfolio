import { describe, expect, it } from "vitest";
import { hintFor } from "../../src/game/core/golf/preview";
import { FOOTHILLS, fly, launch } from "./helpers";

describe("golf aim hint (PLAN_GOLF §4.6)", () => {
  it("equals a flush, 100%, no-wind shot on flat fairway and ignores wind", () => {
    for (const c of ["D", "7i", "SW"] as const) {
      const hint = hintFor(FOOTHILLS, c, "full", 0, { surface: c === "D" ? "tee" : "fairway", up: 0, side: 0 });
      const r = fly(launch(c));
      expect(hint.carry).toBeCloseTo(r.carry, 6);
      expect(hint.total).toBeCloseTo(r.total, 6);
      expect(fly(launch(c), undefined, 0, 8).carry).not.toBeCloseTo(hint.carry, 0);
    }
  });
});
