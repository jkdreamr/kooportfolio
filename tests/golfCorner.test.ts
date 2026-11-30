import { describe, expect, it } from "vitest";
import { canWalk } from "../src/game/core/world";
import { GOLF_SITES } from "../src/game/core/golfSites";

// The island golf corners (world/GolfPavilion.tsx): the pavilion and the
// parked cart are solid, the green, bunker and practice tee are walkable,
// and the paths past them stay open.
describe("golf corner walk fixtures", () => {
  it("Stanford: prompt open, cart and pavilion solid, flat pieces walkable", () => {
    expect(canWalk(...GOLF_SITES.stanford.prompt, "stanford")).toBe(true);
    expect(canWalk(16.35, 70.5, "stanford")).toBe(false);
    expect(canWalk(11.6, 70.5, "stanford")).toBe(true);
    expect(canWalk(14, 70.5, "stanford")).toBe(false);
    for (const [x, z] of [
      [25.4, 72.7],
      [19.2, 74],
      [10.9, 72.8],
      [5.6, 72.8],
      [-0.6, 72.8],
      [14, 66.5],
      [14, 74],
      [19.5, 70.5],
    ] as const)
      expect(canWalk(x, z, "stanford"), `${x},${z}`).toBe(true);
  });
  it("Korea: prompt open, cart and pavilion solid, east corridor and flat pieces walkable", () => {
    expect(canWalk(...GOLF_SITES.korea.prompt, "korea")).toBe(true);
    expect(canWalk(-34.3, -38.9, "korea")).toBe(false);
    expect(canWalk(-31, -39.5, "korea")).toBe(false);
    for (const [x, z] of [
      [-34.8, -36.3],
      [-31.6, -33.75],
      [-27.4, -35.3],
      [-30, -35.4],
      [-28.6, -28.6],
      [-27.5, -41],
      [-27.5, -44],
      [-28.5, -38],
    ] as const)
      expect(canWalk(x, z, "korea"), `${x},${z}`).toBe(true);
  });
});
