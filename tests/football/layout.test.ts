import { describe, expect, it } from "vitest";
import { layoutFor, LH, LW } from "../../src/game/scenes/football/camera";

describe("landscape frame layout", () => {
  it("matches the plan's table", () => {
    expect(layoutFor(1440, 900, 1)).toMatchObject({ k: 4, cssW: 1280, cssH: 720, left: 80, top: 90, bars: "tb", rotated: false });
    expect(layoutFor(1440, 900, 2)).toMatchObject({ k: 9, cssW: 1440, cssH: 810, left: 0, top: 45, bars: "tb" });
    expect(layoutFor(1024, 640, 1)).toMatchObject({ k: 3, cssW: 960, cssH: 540, left: 32, top: 50 });
    expect(layoutFor(844, 390, 3)).toMatchObject({ k: 6, cssW: 640, cssH: 360, left: 102, top: 15, bars: "lr", rotated: false });
    expect(layoutFor(390, 844, 3)).toMatchObject({ k: 6, cssW: 640, cssH: 360, left: 102, top: 15, bars: "lr", rotated: true, stageW: 844, stageH: 390 });
    expect(layoutFor(390, 844, 3, "upright")).toMatchObject({ k: 3, cssW: 320, cssH: 180, rotated: false, upright: true });
  });
  const pairs: [number, number, number][] = [];
  for (const [w, h] of [
    [390, 844], [844, 390], [375, 667], [667, 375], [320, 568], [568, 320], [1440, 900], [1280, 720], [1024, 640], [1920, 1080],
    [2560, 1440], [800, 600], [430, 932], [932, 430], [1366, 768], [360, 740], [740, 360], [1180, 820], [820, 1180], [600, 900],
  ])
    for (const dpr of [1, 2]) pairs.push([w, h, dpr]);
  for (const [w, h, dpr] of pairs)
    it(`${w}×${h}@${dpr}: integer scale, fits, device-pixel edges`, () => {
      const l = layoutFor(w, h, dpr);
      expect(l.k).toBeGreaterThanOrEqual(1);
      expect(Number.isInteger(l.k)).toBe(true);
      expect(l.cssW * dpr).toBeCloseTo(LW * l.k, 9);
      expect(l.cssH * dpr).toBeCloseTo(LH * l.k, 9);
      expect(l.left + l.cssW).toBeLessThanOrEqual(l.stageW + 1e-9);
      expect(l.top + l.cssH).toBeLessThanOrEqual(l.stageH + 1e-9);
      expect(l.left).toBeGreaterThanOrEqual(0);
      expect(l.top).toBeGreaterThanOrEqual(0);
      expect(Number.isInteger(Math.round(l.left * dpr * 1e6) / 1e6)).toBe(true);
      expect(Number.isInteger(Math.round(l.top * dpr * 1e6) / 1e6)).toBe(true);
      expect(l.rotated).toBe(h > w && w < 600);
      if (l.rotated) expect([l.stageW, l.stageH]).toEqual([h, w]);
      const u = layoutFor(w, h, dpr, "upright");
      expect(u.rotated).toBe(false);
    });
});
