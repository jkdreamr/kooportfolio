import { describe, expect, it } from "vitest";
import { layoutFor, MAX_LH, MAX_LW } from "../../src/game/scenes/football/camera";

describe("integer-scale layout", () => {
  it("matches the plan's examples", () => {
    expect(layoutFor(390, 844, 1)).toMatchObject({ k: 2, LW: 195, LH: 400, cssW: 390, cssH: 800 });
    expect(layoutFor(1440, 900, 1)).toMatchObject({ k: 3, LW: 216, LH: 300, cssW: 648, cssH: 900 });
  });
  for (const [w, h, dpr] of [
    [390, 844, 1],
    [390, 844, 2],
    [390, 844, 3],
    [1440, 900, 1],
    [1440, 900, 2],
    [844, 390, 1],
    [844, 390, 2],
    [320, 568, 1],
    [320, 568, 2],
    [900, 700, 1],
  ] as const)
    it(`${w}×${h}@${dpr}: k ≥ 1, fits, device size is an integer multiple`, () => {
      const l = layoutFor(w, h, dpr);
      expect(l.k).toBeGreaterThanOrEqual(1);
      expect(Number.isInteger(l.k)).toBe(true);
      expect(l.LW).toBeLessThanOrEqual(MAX_LW);
      expect(l.LH).toBeLessThanOrEqual(MAX_LH);
      expect(l.cssW).toBeLessThanOrEqual(w + 1e-9);
      expect(l.cssH).toBeLessThanOrEqual(h + 1e-9);
      expect(l.left + l.cssW).toBeLessThanOrEqual(w + 1e-9);
      expect(l.cssW * dpr).toBeCloseTo(l.LW * l.k, 9);
      expect(l.cssH * dpr).toBeCloseTo(l.LH * l.k, 9);
      expect(Number.isInteger(Math.round(l.left * dpr * 1e6) / 1e6)).toBe(true);
      expect(Number.isInteger(Math.round(l.top * dpr * 1e6) / 1e6)).toBe(true);
    });
});
