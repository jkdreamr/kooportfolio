import { describe, expect, it } from "vitest";
import { createGame } from "../../src/game/core/football";
import { CAM_MAX, CAM_MIN, fieldXAt, fieldYAt, frameToClient, layoutFor, moveFromKeys, screenX, screenY, toFrame, toStage, fromStage } from "../../src/game/scenes/football/camera";

describe("field ↔ screen ↔ pointer mapping", () => {
  it("field → screen → field within half a pixel", () => {
    for (let cam = CAM_MIN; cam <= CAM_MAX; cam += 3.7)
      for (let y = cam; y < cam + 64; y += 1.3)
        for (let x = 0; x <= 28; x += 1.7) {
          expect(Math.abs(fieldYAt(screenX(y, cam), cam) - y)).toBeLessThanOrEqual(0.5 / 5 + 1e-9);
          expect(Math.abs(fieldXAt(screenY(x)) - x)).toBeLessThanOrEqual(0.5 / 5 + 1e-9);
        }
  });
  it("offence drives right, field x 0 is the top", () => {
    expect(screenX(40, 30)).toBeGreaterThan(screenX(35, 30));
    expect(screenY(2)).toBeLessThan(screenY(20));
  });
  it("toStage round-trips, rotated and not", () => {
    const out = new Float64Array(2),
      back = new Float64Array(2);
    for (const l of [layoutFor(1440, 900, 1), layoutFor(390, 844, 3), layoutFor(390, 844, 3, "upright")])
      for (let cx = 0; cx < l.vw; cx += 37)
        for (let cy = 0; cy < l.vh; cy += 41) {
          toStage(cx, cy, l, out);
          fromStage(out[0], out[1], l, back);
          expect(back[0]).toBeCloseTo(cx, 9);
          expect(back[1]).toBeCloseTo(cy, 9);
        }
    // Rotated 90° clockwise: the stage's top-left is the screen's top-right.
    const r = layoutFor(390, 844, 3);
    expect(Array.from(toStage(390, 0, r, out))).toEqual([0, 0]);
  });
  it("a pointer at a receiver's drawn spot resolves to that frame pixel (both modes)", () => {
    const s = createGame({ seed: 3 });
    for (const l of [layoutFor(1440, 900, 1), layoutFor(390, 844, 3), layoutFor(844, 390, 3)]) {
      const cam = 10;
      for (let i = 1; i <= 4; i++) {
        const fx = screenX(s.y[i], cam),
          fy = screenY(s.x[i]) - 9;
        const c = frameToClient(fx, fy, l, new Float64Array(2));
        const f = toFrame(c[0], c[1], l, new Float64Array(2));
        expect(f[0]).toBeCloseTo(fx, 6);
        expect(f[1]).toBeCloseTo(fy, 6);
      }
    }
  });
  it("keys: right/left is downfield, down/up is across", () => {
    const o = { moveX: 0, moveY: 0 };
    expect(moveFromKeys(false, false, false, true, o)).toEqual({ moveX: 0, moveY: 1 });
    expect(moveFromKeys(false, false, true, false, o)).toEqual({ moveX: 0, moveY: -1 });
    expect(moveFromKeys(false, true, false, false, o)).toEqual({ moveX: 1, moveY: 0 });
    expect(moveFromKeys(true, false, false, false, o)).toEqual({ moveX: -1, moveY: 0 });
  });
});
