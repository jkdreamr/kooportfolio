import { describe, expect, it } from "vitest";
import { canWalk, walkHeightAt } from "../src/game/core/world";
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
      [25.4, 71.7],
      [19.4, 73.2],
      [10.9, 72.8],
      [5.6, 72.8],
      [-0.6, 72.3],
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
      [-33.6, -35.9],
      [-31.6, -33.4],
      [-27.4, -35.3],
      [-30, -35.4],
      [-26.9, -27.9],
      [-27.5, -41],
      [-27.5, -44],
      [-28.5, -38],
    ] as const)
      expect(canWalk(x, z, "korea"), `${x},${z}`).toBe(true);
  });
});

describe("golf corners stand on their island", () => {
  for (const world of ["stanford", "korea"] as const)
    it(`${world}: every piece's footprint is on walkable land (or inside the pavilion solid), at ground height`, async () => {
      const { cornerPieces } = await import("../src/game/world/GolfPavilion");
      const [sx, sz, shx, shz] = GOLF_SITES[world].solid;
      for (const [name, x, z, rx, rz] of cornerPieces(world))
        for (let a = 0; a < 16; a++)
          for (const k of [0, 0.5, 1]) {
            const px = x + Math.cos((a / 16) * Math.PI * 2) * rx * k,
              pz = z + Math.sin((a / 16) * Math.PI * 2) * rz * k;
            const inSolid = Math.abs(px - sx) <= shx + 0.3 && Math.abs(pz - sz) <= shz + 0.3;
            expect(inSolid || canWalk(px, pz, world), `${world} ${name} at ${px.toFixed(1)},${pz.toFixed(1)}`).toBe(true);
            expect(Math.abs(walkHeightAt(px, pz, world))).toBeLessThan(1.5);
          }
    });
});
