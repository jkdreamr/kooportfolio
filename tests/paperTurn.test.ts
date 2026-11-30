// The page turn's two pure curves: where the fold is over time, and how the
// rolled paper is shaded. (The drawing itself is checked in a browser:
// scripts/qa/smoke.mjs site steps and the frame captures.)
import { describe, expect, it } from "vitest";
import { peelEase, rollShade } from "../src/site/paperTurn";

describe("page turn", () => {
  it("the fold runs from the top of the sheet to past its end, never backwards", () => {
    expect(peelEase(0)).toBe(0);
    expect(peelEase(1)).toBe(1);
    expect(peelEase(-1)).toBe(0);
    expect(peelEase(2)).toBe(1);
    let last = 0;
    let fastest = 0;
    for (let i = 1; i <= 100; i++) {
      const p = peelEase(i / 100);
      expect(p).toBeGreaterThanOrEqual(last);
      fastest = Math.max(fastest, p - last);
      last = p;
    }
    // A slow lift and a soft exit: no frame-to-frame jump over 2% of the way
    // at 100 steps, and it starts and ends gently.
    expect(fastest).toBeLessThan(0.021);
    expect(peelEase(0.1)).toBeLessThan(0.03);
    expect(1 - peelEase(0.9)).toBeLessThan(0.03);
  });

  it("the roll is lit from above: dark at its silhouette, bright past the crown, and continuous", () => {
    expect(rollShade(0)).toBe(0);
    const edge = rollShade(Math.PI / 2);
    expect(edge).toBeGreaterThan(0.2);
    // Front and back meet at the silhouette without a step.
    expect(Math.abs(rollShade(Math.PI / 2 - 1e-6) - edge)).toBeLessThan(0.05);
    expect(rollShade(Math.PI * 0.85)).toBeLessThan(0.08);
    for (let phi = 0; phi <= Math.PI; phi += 0.05) {
      expect(rollShade(phi)).toBeGreaterThanOrEqual(0);
      expect(rollShade(phi)).toBeLessThan(0.35);
    }
  });
});
