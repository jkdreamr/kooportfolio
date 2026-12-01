import { describe, expect, it } from "vitest";
import { canStand, canWalk, findPath, walkHeightAt } from "../src/game/core/world";
import { GOLF_SITES } from "../src/game/core/golfSites";
import { golfFloor, installWalkFloors } from "../src/game/core/walkFloors";
import { GROUND_Y, MAX_STEP } from "../src/game/core/walkSurfaces";
import { HERO_SPOTS } from "../src/game/core/heroSpots";
import { journeyPose } from "../src/game/core/journeyPath";
import { railForWorld, railPose } from "../src/game/core/islandRail";
import { GOLF_HOLES, cornerPieces, fieldAt, golfLand, golfLiftAt, toWorld, type GolfWorld } from "../src/game/world/golfHole";

// The signature holes (world/golfHole.ts, drawn by world/GolfPavilion.tsx):
// the walker's floor is the sculpted ground itself, as the lazy chunk
// installs it.
installWalkFloors();
golfFloor.at = (x, z, world) => {
  const lift = world ? golfLiftAt(world, x, z) : undefined;
  return lift === undefined ? undefined : GROUND_Y + lift;
};
const WORLDS = ["home", "stanford", "korea"] as const;
/** A found path's every leg is walkable (no riser over a step) and it ends
 * at the target. */
function reach(world: GolfWorld, from: readonly [number, number], to: readonly [number, number]) {
  const path = findPath([from[0], from[1]], [to[0], to[1]], world);
  expect(path.length, `${world}: a path to ${to}`).toBeGreaterThan(0);
  let [x, z] = from;
  for (const [nx, nz] of path) {
    const steps = Math.ceil(Math.hypot(nx - x, nz - z) / 0.1);
    for (let i = 1; i <= steps; i++) {
      const px = x + ((nx - x) * i) / steps,
        pz = z + ((nz - z) * i) / steps,
        qx = x + ((nx - x) * (i - 1)) / steps,
        qz = z + ((nz - z) * (i - 1)) / steps;
      expect(canStand(px, pz, world), `${world}: standing at ${px.toFixed(1)},${pz.toFixed(1)}`).toBe(true);
      expect(Math.abs(walkHeightAt(px, pz, world) - walkHeightAt(qx, qz, world)), `${world}: riser at ${px.toFixed(1)},${pz.toFixed(1)}`).toBeLessThanOrEqual(MAX_STEP);
    }
    [x, z] = [nx, nz];
  }
  expect(Math.hypot(x - to[0], z - to[1])).toBeLessThan(1.1);
}

describe("golf corner walk fixtures", () => {
  for (const world of ["stanford", "korea"] as const)
    it(`${world}: prompt open, hut and cart solid, the corner's ground walkable`, () => {
      const site = GOLF_SITES[world],
        C = GOLF_HOLES[world].corner!;
      expect(canWalk(site.prompt[0], site.prompt[1], world)).toBe(true);
      expect(canWalk(site.pavilion[0], site.pavilion[1], world)).toBe(false);
      expect(canWalk(C.cart[0], C.cart[1], world)).toBe(false);
      const [sx, sz, shx, shz] = site.solid;
      for (const [name, x, z, rx, rz] of cornerPieces(world))
        for (let a = 0; a < 16; a++)
          for (const k of [0, 0.5, 1]) {
            const px = x + Math.cos((a / 16) * Math.PI * 2) * rx * k,
              pz = z + Math.sin((a / 16) * Math.PI * 2) * rz * k;
            const inSolid = Math.abs(px - sx) <= shx + 0.3 && Math.abs(pz - sz) <= shz + 0.3;
            expect(inSolid || canStand(px, pz, world), `${world} ${name} at ${px.toFixed(1)},${pz.toFixed(1)}`).toBe(true);
            expect(Math.abs(walkHeightAt(px, pz, world))).toBeLessThan(1.5);
          }
    });
});

describe("the signature holes are part of their island", () => {
  for (const world of WORLDS) {
    const L = GOLF_HOLES[world],
      F = L.isle,
      n = F.neck!;
    const spawn = HERO_SPOTS[world].position;
    const pin = toWorld(F, F.pin[0], F.pin[1] - 0.8);
    it(`${world}: the engine's land decks are the hole's land`, () => {
      expect(GOLF_SITES[world].land, JSON.stringify(golfLand(world))).toEqual(golfLand(world));
    });
    it(`${world}: tee, green${world === "home" ? "" : ", hut and practice green"} are reachable on foot from the spawn`, () => {
      reach(world, [spawn[0], spawn[1]], [L.tee[0], L.tee[1]]);
      reach(world, [spawn[0], spawn[1]], pin);
      if (world === "home") return;
      reach(world, [spawn[0], spawn[1]], GOLF_SITES[world].prompt);
      const C = L.corner!;
      reach(world, [spawn[0], spawn[1]], toWorld(C, C.pin[0], C.pin[1] - 0.6));
    });
    it(`${world}: the walker climbs what is drawn`, () => {
      // Up onto the tee, up the neck, onto the green's rise, down into sand.
      expect(walkHeightAt(L.tee[0], L.tee[1], world)).toBeCloseTo(0.32);
      expect(walkHeightAt(...pin, world)).toBeGreaterThan(F.top + F.rise - 0.05);
      const [ta, tb] = F.traps[0];
      const sand = toWorld(F, ta, tb);
      expect(walkHeightAt(...sand, world)).toBeLessThan(F.top - 0.15);
      const [ra, rb] = [n.a, n.from + 1];
      expect(walkHeightAt(...toWorld(F, ra, rb), world)).toBeLessThan(0.1);
      // No slope steeper than a step anywhere a walker can stand.
      for (let a = -F.ra; a <= F.ra; a += 0.1)
        for (let b = n.from; b <= F.rb; b += 0.1) {
          const [x, z] = toWorld(F, a, b),
            [x1, z1] = toWorld(F, a + 0.1, b),
            [x2, z2] = toWorld(F, a, b + 0.1);
          if (!canStand(x, z, world)) continue;
          for (const [qx, qz] of [
            [x1, z1],
            [x2, z2],
          ])
            if (canStand(qx, qz, world)) expect(Math.abs(walkHeightAt(qx, qz, world) - walkHeightAt(x, z, world)), `${world} at ${a.toFixed(2)},${b.toFixed(2)}`).toBeLessThan(MAX_STEP);
        }
    });
    it(`${world}: nobody stands on air, in the pond or in a trunk`, () => {
      const [land] = [GOLF_SITES[world].land];
      for (const [cx, cz, hx, hz] of land)
        for (let x = cx - hx - 1; x <= cx + hx + 1; x += 0.37)
          for (let z = cz - hz - 1; z <= cz + hz + 1; z += 0.37) {
            if (!canStand(x, z, world) || canWalk(x, z, world)) continue;
            const [a, b] = [(x - F.at[0]) * F.b[1] - (z - F.at[1]) * F.b[0], (x - F.at[0]) * F.b[0] + (z - F.at[1]) * F.b[1]];
            const g = fieldAt(F, a, b);
            // On the lawn behind the cliff the island's own rules decide.
            if (b < n.from + 2) continue;
            expect(g && g.zone !== "water", `${world} at ${x.toFixed(1)},${z.toFixed(1)}`).toBeTruthy();
          }
      const [pa, pb] = F.pond!;
      expect(canStand(...toWorld(F, pa, pb), world), "pond").toBe(false);
      expect(canStand(...toWorld(F, F.trees[0][0], F.trees[0][1]), world), "trunk").toBe(false);
    });
    it(`${world}: clear of the jet; the railway crosses the neck at grade`, () => {
      // The jet's low passes stay well off the headland and its flag.
      for (let i = 0; i <= 2000; i++) {
        const p = journeyPose("plane", i / 2000, world);
        if (p.y < 14) expect(Math.hypot(p.x - F.at[0], p.z - F.at[1]), `${world} jet at ${i / 2000}`).toBeGreaterThan(Math.max(F.ra, F.rb) + 9);
      }
      if (world === "korea") return;
      // The track meets the neck on the ground, and nowhere touches the green's headland.
      let crossings = 0;
      for (let i = 0; i < 6000; i++) {
        const p = railPose(i / 6000, 0, world);
        const [a, b] = [(p.x - F.at[0]) * F.b[1] - (p.z - F.at[1]) * F.b[0], (p.x - F.at[0]) * F.b[0] + (p.z - F.at[1]) * F.b[1]];
        const g = fieldAt(F, a, b);
        if (!g) continue;
        expect(g.rho, `${world}: rail on the headland`).toBeGreaterThan(1);
        expect(Math.abs(0.15 + g.h - railForWorld(world).height)).toBeLessThan(0.3);
        crossings++;
      }
      expect(crossings).toBeGreaterThan(0);
    });
  }
});
